#!/usr/bin/env python3
"""
DataPulse Daily Morning Pipeline (Stdlib-Only)
Fetches live RSS/Atom feeds across 7 AI & Data Engineering topics, deduplicates,
balances coverage, enriches via Gemini API (if GEMINI_API_KEY is set) or smart
deterministic fallback, detects cross-vendor interconnections, and atomically
writes public/data/brief.json.
"""

from __future__ import annotations

import email.utils
import hashlib
import html
import json
import os
import re
import ssl
import sys
import tempfile
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent.parent
OUTPUT_PATH = ROOT_DIR / "public" / "data" / "brief.json"

FETCH_TIMEOUT_SECONDS = 12
RETENTION_DAYS = 14
MAX_TOTAL_STORIES = 84
MAX_PER_TOPIC = 14
USER_AGENT = "DataPulseBot/1.0 (+https://pcbzmani.github.io/datapulse/; RSS News Aggregator)"

DOHA_TZ = timezone(timedelta(hours=3))

TOPICS: dict[str, dict[str, Any]] = {
    "openai": {
        "label": "OpenAI",
        "feeds": [
            {"url": "https://openai.com/news/rss.xml", "source": "OpenAI News"},
            {
                "url": "https://news.google.com/rss/search?q=%22OpenAI%22+OR+%22ChatGPT%22+when:5d&hl=en-US&gl=US&ceid=US:en",
                "source": "Google News",
                "is_google_news": True,
            },
        ],
    },
    "claude": {
        "label": "Anthropic Claude",
        "feeds": [
            {
                "url": "https://news.google.com/rss/search?q=%22Anthropic%22+OR+%22Claude+AI%22+OR+%22Claude+Code%22+when:5d&hl=en-US&gl=US&ceid=US:en",
                "source": "Google News",
                "is_google_news": True,
            },
            {
                "url": "https://simonwillison.net/atom/everything/",
                "source": "Simon Willison",
                "keywords": ["claude", "anthropic", "llm", "mcp", "model context protocol", "agent"],
            },
        ],
    },
    "gemini": {
        "label": "Google Gemini",
        "feeds": [
            {"url": "https://blog.google/technology/ai/rss/", "source": "Google AI Blog"},
            {"url": "https://deepmind.google/blog/rss.xml", "source": "Google DeepMind"},
            {
                "url": "https://cloudblog.withgoogle.com/products/data-analytics/rss/",
                "source": "Google Cloud Data",
            },
        ],
    },
    "databricks": {
        "label": "Databricks",
        "feeds": [
            {"url": "https://www.databricks.com/feed", "source": "Databricks Blog"},
            {
                "url": "https://news.google.com/rss/search?q=%22Databricks%22+when:7d&hl=en-US&gl=US&ceid=US:en",
                "source": "Google News",
                "is_google_news": True,
            },
        ],
    },
    "snowflake": {
        "label": "Snowflake",
        "feeds": [
            {"url": "https://www.snowflake.com/en/blog/feed/", "source": "Snowflake Blog"},
            {
                "url": "https://news.google.com/rss/search?q=%22Snowflake%22+(data+OR+AI+OR+Cortex+OR+Iceberg)+when:7d&hl=en-US&gl=US&ceid=US:en",
                "source": "Google News",
                "is_google_news": True,
            },
        ],
    },
    "graph": {
        "label": "Neo4j & Graph",
        "feeds": [
            {"url": "https://neo4j.com/blog/feed/", "source": "Neo4j Blog"},
            {
                "url": "https://news.google.com/rss/search?q=%22Neo4j%22+OR+%22GraphRAG%22+OR+%22knowledge+graph%22+when:7d&hl=en-US&gl=US&ceid=US:en",
                "source": "Google News",
                "is_google_news": True,
            },
        ],
    },
    "data-eng": {
        "label": "Data Eng Blogs",
        "feeds": [
            {"url": "https://www.ssp.sh/index.xml", "source": "Simon Späti (ssp.sh)"},
            {"url": "https://www.confessionsofadataguy.com/feed/", "source": "Confessions of a Data Guy"},
            {"url": "https://delta.io/blog/rss.xml", "source": "Delta Lake Blog"},
            {"url": "https://medium.com/feed/tag/data-engineering", "source": "Medium Data Eng"},
            {
                "url": "https://news.google.com/rss/search?q=%22Apache+Iceberg%22+OR+%22Apache+Spark%22+OR+%22data+engineering%22+when:5d&hl=en-US&gl=US&ceid=US:en",
                "source": "Google News",
                "is_google_news": True,
            },
        ],
    },
}

TOPIC_ORDER = ["openai", "claude", "gemini", "databricks", "snowflake", "graph", "data-eng"]

THEME_RULES: list[dict[str, Any]] = [
    {
        "theme": "Agents & MCP",
        "keywords": [
            "agent", "agentic", "mcp", "model context protocol", "tool use",
            "coding agent", "claude code", "codex", "autonomous", "workflow", "orchestrat",
        ],
        "headline": "AI Agents & Tool Protocols Converging Across Platforms",
        "angle": "Both frontier labs and enterprise data platforms are standardizing how autonomous agents call tools, query governed data, and execute multi-step engineering workflows.",
    },
    {
        "theme": "Lakehouse & Iceberg",
        "keywords": [
            "iceberg", "delta lake", "lakehouse", "parquet", "unity catalog", "polaris",
            "open table", "catalog", "storage engine", "medallion", "duckdb", "fabric",
        ],
        "headline": "Open Table Formats & Lakehouse Interoperability",
        "angle": "Iceberg and Delta interoperability continues reshaping warehouse vs. lakehouse boundaries, reducing vendor lock-in for multi-engine analytics teams.",
    },
    {
        "theme": "GraphRAG & Knowledge Graphs",
        "keywords": [
            "graphrag", "knowledge graph", "neo4j", "cypher", "ontology", "entity",
            "semantic layer", "context graph", "retrieval", "rag", "vector", "memory",
        ],
        "headline": "Structured Context, RAG & Knowledge Graphs for Reliable AI",
        "angle": "Teams moving past naive vector search are pairing LLMs with knowledge graphs, semantic layers, and structured retrieval to curb hallucinations in production.",
    },
    {
        "theme": "AI Models & Reasoning",
        "keywords": [
            "model", "reasoning", "multimodal", "gpt", "claude", "gemini", "deepmind",
            "context window", "inference", "distill", "fine-tun", "foundation model", "llm",
        ],
        "headline": "Frontier Model Releases Shifting Cost-Performance Tradeoffs",
        "angle": "Rapid leaps in reasoning, context length, and inference latency across major model providers directly alter build-vs-buy and routing strategies for AI pipelines.",
    },
    {
        "theme": "Enterprise Data Cloud",
        "keywords": [
            "cortex", "snowflake", "databricks", "bigquery", "enterprise", "governance",
            "security", "warehouse", "sql", "bi ", "analytics", "cloud", "platform", "partnership",
        ],
        "headline": "Enterprise Data Clouds Racing to Embed Native AI",
        "angle": "Cloud data platforms are bringing LLM inference, governance, and analytics closer to where enterprise datasets already live—cutting data movement overhead.",
    },
    {
        "theme": "Spark & Pipelines",
        "keywords": [
            "spark", "etl", "elt", "pipeline", "streaming", "kafka", "flink", "airflow",
            "dbt", "ingestion", "batch", "orchestration", "data quality", "observability",
        ],
        "headline": "Modern Data Pipelines, Streaming & Execution Engines",
        "angle": "Advances in distributed compute, streaming ingestion, and pipeline observability remain foundational for feeding clean, low-latency data into downstream AI systems.",
    },
    {
        "theme": "Open Source & Benchmarks",
        "keywords": [
            "open source", "open-source", "benchmark", "eval", "evaluation", "apache",
            "github", "weights", "release", "sdk", "api", "developer", "cli",
        ],
        "headline": "Open-Source Tooling, APIs & Engineering Benchmarks",
        "angle": "New SDKs, open benchmarks, and developer CLIs are accelerating iteration speed and making cross-vendor evaluation more transparent for engineering teams.",
    },
]

TAG_KEYWORDS: list[tuple[str, list[str]]] = [
    ("Agents", ["agent", "agentic", "autonomous"]),
    ("MCP", ["mcp", "model context protocol"]),
    ("Iceberg", ["iceberg"]),
    ("Delta Lake", ["delta lake", "delta.io"]),
    ("GraphRAG", ["graphrag", "knowledge graph", "neo4j", "cypher"]),
    ("RAG", ["rag", "retrieval"]),
    ("Spark", ["spark", "pyspark"]),
    ("Lakehouse", ["lakehouse", "unity catalog", "polaris"]),
    ("SQL & BI", ["sql", "warehouse", "analytics", "bigquery", "cortex"]),
    ("Pipelines", ["pipeline", "etl", "elt", "dbt", "airflow", "streaming", "kafka"]),
    ("Reasoning", ["reasoning", "thinking", "benchmark"]),
    ("Multimodal", ["multimodal", "vision", "audio", "video"]),
    ("Governance", ["governance", "security", "compliance", "privacy"]),
    ("Open Source", ["open source", "open-source", "apache", "github"]),
    ("Developer Tools", ["sdk", "api", "cli", "coding", "claude code", "codex"]),
]

TRACKING_QUERY_PARAMS = {
    "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content",
    "utm_id", "fbclid", "gclid", "mc_cid", "mc_eid", "ref", "source",
}

TAG_RE = re.compile(r"<[^>]+>")
SCRIPT_STYLE_RE = re.compile(r"<(script|style)[^>]*>.*?</\1>", re.IGNORECASE | re.DOTALL)
WHITESPACE_RE = re.compile(r"\s+")
NON_ALNUM_RE = re.compile(r"[^a-z0-9]+")
BARE_AMP_RE = re.compile(r"&(?!#?\w+;)")
INVALID_XML_CHAR_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f]")


def is_safe_http_url(url: str) -> bool:
    if not url or not isinstance(url, str):
        return False
    try:
        parsed = urllib.parse.urlsplit(url.strip())
    except ValueError:
        return False
    return parsed.scheme in ("http", "https") and bool(parsed.netloc)


def canonicalize_url(url: str) -> str:
    parsed = urllib.parse.urlsplit(url.strip())
    scheme = parsed.scheme.lower()
    netloc = parsed.netloc.lower()
    if netloc.startswith("www."):
        netloc = netloc[4:]
    path = parsed.path.rstrip("/") or "/"
    query_pairs = urllib.parse.parse_qsl(parsed.query, keep_blank_values=False)
    filtered = [(k, v) for k, v in query_pairs if k.lower() not in TRACKING_QUERY_PARAMS]
    query = urllib.parse.urlencode(filtered, doseq=True)
    return urllib.parse.urlunsplit((scheme, netloc, path, query, ""))


def make_story_id(url: str) -> str:
    canon = canonicalize_url(url)
    return hashlib.sha256(canon.encode("utf-8")).hexdigest()[:12]


def normalize_headline(title: str) -> str:
    return NON_ALNUM_RE.sub(" ", title.lower()).strip()


def clean_html_text(raw: str) -> str:
    if not raw:
        return ""
    text = SCRIPT_STYLE_RE.sub(" ", raw)
    text = html.unescape(text)
    text = TAG_RE.sub(" ", text)
    text = html.unescape(text)
    text = WHITESPACE_RE.sub(" ", text).strip()
    return text


def truncate_word_boundary(text: str, max_len: int) -> str:
    text = WHITESPACE_RE.sub(" ", text).strip()
    if len(text) <= max_len:
        return text
    cut = text[:max_len].rsplit(" ", 1)[0].rstrip(" ,;:-")
    if not cut:
        cut = text[:max_len].rstrip()
    return cut + "…"


def extract_two_sentences(text: str, max_len: int = 270) -> str:
    text = WHITESPACE_RE.sub(" ", text).strip()
    if not text:
        return ""
    # Split on sentence boundaries while avoiding common abbreviations
    parts = re.split(r"(?<=[.!?])\s+(?=[A-Z0-9\"'])", text)
    selected: list[str] = []
    for part in parts:
        cleaned = part.strip()
        if not cleaned:
            continue
        selected.append(cleaned)
        joined = " ".join(selected)
        if len(selected) >= 2 or len(joined) >= max_len:
            break
    result = " ".join(selected)
    if len(result) > max_len:
        result = truncate_word_boundary(result, max_len)
    if result and result[-1] not in ".!?…":
        result += "."
    return result


def parse_date(raw: str | None) -> datetime | None:
    if not raw:
        return None
    raw = raw.strip()
    if not raw:
        return None
    # Try RFC 2822 (RSS pubDate)
    try:
        dt = email.utils.parsedate_to_datetime(raw)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc)
    except (TypeError, ValueError, IndexError):
        pass
    # Try ISO 8601 (Atom published/updated)
    iso = raw.replace("Z", "+00:00")
    try:
        dt = datetime.fromisoformat(iso)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc)
    except ValueError:
        pass
    # Common fallback formats
    for fmt in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%d", "%a, %d %b %Y %H:%M:%S"):
        try:
            dt = datetime.strptime(raw[:19], fmt)
            return dt.replace(tzinfo=timezone.utc)
        except ValueError:
            continue
    return None


def local_tag(tag: str) -> str:
    if "}" in tag:
        return tag.split("}", 1)[1].lower()
    return tag.lower()


def child_text(elem: ET.Element, *names: str) -> str:
    wanted = {n.lower() for n in names}
    for child in elem:
        if local_tag(child.tag) in wanted:
            text = "".join(child.itertext()).strip()
            if text:
                return text
    return ""


def extract_atom_link(entry: ET.Element) -> str:
    fallback = ""
    for child in entry:
        if local_tag(child.tag) == "link":
            href = (child.attrib.get("href") or "").strip()
            rel = (child.attrib.get("rel") or "alternate").lower()
            if href and rel == "alternate":
                return href
            if href and not fallback:
                fallback = href
            if not href and child.text and child.text.strip():
                fallback = child.text.strip()
    return fallback


def parse_feed_xml(xml_bytes: bytes, feed_cfg: dict[str, Any], topic: str) -> list[dict[str, Any]]:
    raw_text = xml_bytes.decode("utf-8", errors="replace")
    raw_text = INVALID_XML_CHAR_RE.sub("", raw_text).lstrip("\ufeff \t\r\n")
    try:
        root = ET.fromstring(raw_text)
    except ET.ParseError:
        sanitized = BARE_AMP_RE.sub("&amp;", raw_text)
        root = ET.fromstring(sanitized)

    root_name = local_tag(root.tag)
    entries: list[ET.Element] = []
    is_atom = root_name == "feed"

    if is_atom:
        entries = [c for c in root if local_tag(c.tag) == "entry"]
    else:
        for child in root:
            if local_tag(child.tag) == "channel":
                entries.extend([c for c in child if local_tag(c.tag) == "item"])
            elif local_tag(child.tag) == "item":
                entries.append(child)

    items: list[dict[str, Any]] = []
    default_source = feed_cfg["source"]
    is_google_news = bool(feed_cfg.get("is_google_news"))
    filter_keywords = [k.lower() for k in feed_cfg.get("keywords", [])]

    for elem in entries[:30]:
        if is_atom:
            title = clean_html_text(child_text(elem, "title"))
            link = extract_atom_link(elem)
            raw_desc = child_text(elem, "summary", "content")
            pub_raw = child_text(elem, "published", "updated")
            source_name = default_source
        else:
            title = clean_html_text(child_text(elem, "title"))
            link = child_text(elem, "link")
            if not link:
                link = extract_atom_link(elem)
            raw_desc = child_text(elem, "description", "encoded", "summary", "content")
            pub_raw = child_text(elem, "pubdate", "date", "published", "updated")
            source_name = default_source
            if is_google_news:
                gn_source = clean_html_text(child_text(elem, "source"))
                if gn_source:
                    source_name = gn_source
                elif " - " in title:
                    parts = title.rsplit(" - ", 1)
                    if 2 <= len(parts[1]) <= 50:
                        title = parts[0].strip()
                        source_name = parts[1].strip()
                # Strip redundant trailing " - Source" from Google News titles
                suffix = f" - {source_name}"
                if title.endswith(suffix) and len(title) > len(suffix) + 12:
                    title = title[: -len(suffix)].strip()

        if not title or len(title) < 8:
            continue
        if not is_safe_http_url(link):
            continue

        desc_text = clean_html_text(raw_desc)
        if filter_keywords:
            haystack = f"{title} {desc_text}".lower()
            if not any(kw in haystack for kw in filter_keywords):
                continue

        pub_dt = parse_date(pub_raw)
        if pub_dt is None:
            continue

        # Clamp future dates slightly caused by misconfigured feed clocks
        now_utc = datetime.now(timezone.utc)
        if pub_dt > now_utc + timedelta(hours=6):
            pub_dt = now_utc

        items.append(
            {
                "title": title,
                "url": link.strip(),
                "source": source_name,
                "topic": topic,
                "published_dt": pub_dt,
                "raw_desc": desc_text,
            }
        )
    return items


def fetch_feed(feed_cfg: dict[str, Any], topic: str) -> tuple[bool, list[dict[str, Any]]]:
    url = feed_cfg["url"]
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8",
        },
    )
    ctx = ssl.create_default_context()
    try:
        with urllib.request.urlopen(req, timeout=FETCH_TIMEOUT_SECONDS, context=ctx) as resp:
            data = resp.read(2_500_000)
        parsed = parse_feed_xml(data, feed_cfg, topic)
        return True, parsed
    except Exception as exc:
        print(f"[warn] feed failed ({topic} | {feed_cfg['source']}): {exc}", file=sys.stderr)
        return False, []


def detect_tags(title: str, desc: str, topic: str) -> list[str]:
    text = f"{title} {desc}".lower()
    tags: list[str] = []
    for label, kws in TAG_KEYWORDS:
        if any(kw in text for kw in kws):
            tags.append(label)
        if len(tags) >= 4:
            break
    if not tags:
        defaults = {
            "openai": ["AI Models"],
            "claude": ["AI Models"],
            "gemini": ["AI Models"],
            "databricks": ["Lakehouse"],
            "snowflake": ["Data Cloud"],
            "graph": ["Knowledge Graphs"],
            "data-eng": ["Data Engineering"],
        }
        tags = defaults.get(topic, ["AI & Data"])
    return tags


def is_desc_redundant(title: str, desc: str, source: str) -> bool:
    if not desc or len(desc) < 40:
        return True
    norm_t = normalize_headline(title)
    norm_d = normalize_headline(desc)
    norm_s = normalize_headline(source)
    stripped_d = norm_d.replace(norm_s, "").strip()
    if not stripped_d or len(stripped_d) < 25:
        return True
    if stripped_d == norm_t or stripped_d.startswith(norm_t) and len(stripped_d) - len(norm_t) < 28:
        return True
    return False


def build_deterministic_summary(title: str, desc: str, source: str, topic: str) -> str:
    if not is_desc_redundant(title, desc, source):
        summary = extract_two_sentences(desc, max_len=265)
        if summary and len(summary) >= 45:
            return summary
    topic_label = TOPICS[topic]["label"]
    return (
        f"{source} covers a new development in the {topic_label} ecosystem: {title.rstrip('.')}. "
        f"Open the original piece or use Google AI Mode below to explore architecture details and trade-offs."
    )


def build_deterministic_why_it_matters(title: str, desc: str, topic: str) -> str:
    text = f"{title} {desc}".lower()
    if any(k in text for k in ("mcp", "model context protocol", "agent", "agentic", "claude code", "codex")):
        return "Signals how production AI agents are moving from chat demos to governed, tool-using engineering workflows."
    if any(k in text for k in ("iceberg", "delta lake", "polaris", "unity catalog", "parquet", "lakehouse")):
        return "Impacts open table format strategy, cross-engine catalog interoperability, and long-term storage lock-in."
    if any(k in text for k in ("graphrag", "knowledge graph", "neo4j", "cypher", "ontology", "semantic")):
        return "Highlights how structured graph context improves retrieval accuracy and explainability over vector-only RAG."
    if any(k in text for k in ("spark", "flink", "kafka", "streaming", "airflow", "dbt", "pipeline")):
        return "Directly relevant to pipeline reliability, compute efficiency, and latency budgets in modern data stacks."
    if any(k in text for k in ("security", "governance", "privacy", "compliance", "cost", "pricing")):
        return "Shapes enterprise readiness, governance controls, and unit economics when scaling AI workloads."
    if any(k in text for k in ("benchmark", "eval", "reasoning", "context window", "latency", "inference")):
        return "Helps engineering teams re-evaluate model selection, routing, and quality-vs-latency tradeoffs."

    topic_defaults = {
        "openai": "Tracks frontier capabilities and API shifts that influence enterprise AI architecture and model routing.",
        "claude": "Relevant for engineering teams evaluating Anthropic models for coding, reasoning, and agentic workflows.",
        "gemini": "Shows how Google is integrating Gemini models across cloud analytics, BigQuery, and developer tooling.",
        "databricks": "Key for lakehouse architects tracking Databricks compute, governance, and native AI capabilities.",
        "snowflake": "Important for data platform teams evaluating Snowflake Cortex AI, Iceberg support, and warehouse workloads.",
        "graph": "Demonstrates practical patterns for combining graph databases with LLMs and enterprise entity resolution.",
        "data-eng": "Offers hands-on engineering perspective on data architecture, open standards, and day-to-day pipeline craft.",
    }
    return topic_defaults.get(topic, "Worth monitoring for its practical impact on modern AI and data engineering stacks.")


def estimate_read_time(title: str, desc: str) -> int:
    words = len(f"{title} {desc}".split())
    if words > 220:
        return 6
    if words > 120:
        return 4
    return 3


def detect_deterministic_interconnections(stories: list[dict[str, Any]]) -> list[dict[str, Any]]:
    # Prefer recent stories first
    ordered = sorted(stories, key=lambda s: s["publishedAt"], reverse=True)
    interconnections: list[dict[str, Any]] = []
    used_story_counts: dict[str, int] = {}

    for idx, rule in enumerate(THEME_RULES):
        kws = rule["keywords"]
        matched_by_topic: dict[str, list[dict[str, Any]]] = {}

        for story in ordered:
            haystack = f"{story['title']} {story['summary']} {' '.join(story.get('tags', []))}".lower()
            score = sum(1 for kw in kws if kw in haystack)
            if score > 0:
                matched_by_topic.setdefault(story["topic"], []).append((score, story))

        if len(matched_by_topic) < 2:
            continue

        # Select top 1 story from each distinct matching topic (prefer less-reused stories)
        picked: list[dict[str, Any]] = []
        topic_candidates: list[tuple[int, str, dict[str, Any]]] = []
        for topic_id, scored_list in matched_by_topic.items():
            scored_list.sort(
                key=lambda pair: (
                    used_story_counts.get(pair[1]["id"], 0),
                    -pair[0],
                    pair[1]["publishedAt"],
                ),
            )
            # Re-sort cleanly: lower reuse first, higher score second, newer date third
            scored_list.sort(
                key=lambda pair: (
                    -used_story_counts.get(pair[1]["id"], 0),
                    pair[0],
                    pair[1]["publishedAt"],
                ),
                reverse=True,
            )
            best_score, best_story = scored_list[0]
            topic_candidates.append((best_score, topic_id, best_story))

        topic_candidates.sort(key=lambda t: (t[0], t[2]["publishedAt"]), reverse=True)
        for _, _, st in topic_candidates[:4]:
            picked.append(st)

        if len(picked) < 2:
            continue

        unique_topics = list(dict.fromkeys(s["topic"] for s in picked))
        if len(unique_topics) < 2:
            continue

        topic_names = [TOPICS[t]["label"] for t in unique_topics]
        if len(topic_names) == 2:
            vendors_str = f"{topic_names[0]} and {topic_names[1]}"
        else:
            vendors_str = ", ".join(topic_names[:-1]) + f", and {topic_names[-1]}"

        conn_id = f"conn-{idx + 1}-{NON_ALNUM_RE.sub('-', rule['theme'].lower()).strip('-')}"
        interconnections.append(
            {
                "id": conn_id,
                "title": rule["headline"],
                "theme": rule["theme"],
                "explanation": f"Across {vendors_str}, {len(picked)} stories converge on {rule['theme']}. {rule['angle']}",
                "storyIds": [s["id"] for s in picked],
                "topics": unique_topics,
            }
        )
        for st in picked:
            used_story_counts[st["id"]] = used_story_counts.get(st["id"], 0) + 1
        if len(interconnections) >= 5:
            break

    return interconnections


def build_deterministic_digest(
    stories: list[dict[str, Any]],
    interconnections: list[dict[str, Any]],
    edition_label: str,
) -> tuple[str, list[str]]:
    bullets: list[str] = []
    # Pick top story from distinct topic groups for broad executive coverage
    groups = [
        ("AI Labs", ["openai", "claude", "gemini"]),
        ("Lakehouse & Cloud", ["databricks", "snowflake"]),
        ("Graph & Context", ["graph"]),
        ("Data Engineering", ["data-eng"]),
    ]
    for group_name, topic_ids in groups:
        candidates = [s for s in stories if s["topic"] in topic_ids]
        if candidates:
            top = candidates[0]
            t_label = TOPICS[top["topic"]]["label"]
            bullets.append(f"{t_label}: {top['title']} ({top['source']}).")

    if interconnections:
        lead = interconnections[0]
        bullets.append(
            f"Cross-ecosystem signal — {lead['theme']}: {lead['title']} spanning {len(lead['topics'])} topics."
        )

    if len(bullets) < 3:
        for s in stories[:4]:
            entry = f"{TOPICS[s['topic']]['label']}: {s['title']}."
            if entry not in bullets:
                bullets.append(entry)

    digest_title = f"Morning Intelligence Brief — {edition_label.split(' · ')[0]}"
    return digest_title, bullets[:5]


def call_gemini_json(prompt: str, api_key: str) -> tuple[dict[str, Any] | None, str | None]:
    env_model = (os.environ.get("GEMINI_MODEL") or "").strip()
    model_chain: list[str] = []
    for m in (env_model, "gemini-2.5-flash-lite", "gemini-2.5-flash", "gemini-2.0-flash"):
        if m and m not in model_chain:
            model_chain.append(m)

    payload = {
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.25,
            "responseMimeType": "application/json",
        },
    }
    body = json.dumps(payload).encode("utf-8")
    ctx = ssl.create_default_context()

    for model in model_chain:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{urllib.parse.quote(model, safe='')}:generateContent"
        req = urllib.request.Request(
            url,
            data=body,
            method="POST",
            headers={
                "Content-Type": "application/json",
                "x-goog-api-key": api_key,
                "User-Agent": USER_AGENT,
            },
        )
        try:
            with urllib.request.urlopen(req, timeout=35, context=ctx) as resp:
                resp_data = json.loads(resp.read().decode("utf-8"))
            candidates = resp_data.get("candidates") or []
            if not candidates:
                continue
            parts = candidates[0].get("content", {}).get("parts") or []
            raw_text = "".join(p.get("text", "") for p in parts).strip()
            if raw_text.startswith("```"):
                raw_text = re.sub(r"^```(?:json)?\s*", "", raw_text)
                raw_text = re.sub(r"\s*```$", "", raw_text)
            parsed = json.loads(raw_text)
            if isinstance(parsed, dict):
                return parsed, model
        except Exception as exc:
            print(f"[warn] Gemini model {model} failed: {exc}", file=sys.stderr)
            continue
    return None, None


def enrich_with_gemini(
    stories: list[dict[str, Any]],
    api_key: str,
) -> tuple[str | None, str | None, list[str] | None, list[dict[str, Any]] | None]:
    # 1. Enrich up to 24 newest unenriched stories
    to_enrich = [s for s in stories if not s.get("aiEnriched")][:24]
    used_model: str | None = None

    if to_enrich:
        compact_items = [
            {
                "id": s["id"],
                "topic": TOPICS[s["topic"]]["label"],
                "source": s["source"],
                "title": s["title"],
                "excerpt": truncate_word_boundary(s.get("_raw_desc", "") or s["summary"], 320),
            }
            for s in to_enrich
        ]
        prompt = (
            "You are a senior AI & Data Engineering newsletter editor.\n"
            "For each story below, write:\n"
            "- summary: crisp, factual 2-sentence editorial summary (max 250 chars, no hype)\n"
            "- whyItMatters: 1 sharp sentence explaining practical impact for Data/AI Engineers (max 160 chars)\n"
            "Return strict JSON: {\"stories\": [{\"id\": \"...\", \"summary\": \"...\", \"whyItMatters\": \"...\"}]}\n\n"
            f"Stories:\n{json.dumps(compact_items, ensure_ascii=False)}"
        )
        res, model = call_gemini_json(prompt, api_key)
        if res and isinstance(res.get("stories"), list):
            used_model = model
            by_id = {s["id"]: s for s in to_enrich}
            for entry in res["stories"]:
                if not isinstance(entry, dict):
                    continue
                sid = str(entry.get("id") or "")
                target = by_id.get(sid)
                if not target:
                    continue
                summary = clean_html_text(str(entry.get("summary") or ""))
                why = clean_html_text(str(entry.get("whyItMatters") or ""))
                if len(summary) >= 35:
                    target["summary"] = truncate_word_boundary(summary, 280)
                if len(why) >= 20:
                    target["whyItMatters"] = truncate_word_boundary(why, 185)
                target["aiEnriched"] = True

    # 2. Generate Morning Digest & Cross-Story Interconnections from top 32 recent stories
    top_slice = stories[:32]
    digest_input = [
        {
            "id": s["id"],
            "topic": s["topic"],
            "topicLabel": TOPICS[s["topic"]]["label"],
            "source": s["source"],
            "title": s["title"],
            "summary": s["summary"],
        }
        for s in top_slice
    ]
    valid_ids = {s["id"]: s for s in stories}
    synthesis_prompt = (
        "You are writing the Morning Executive Brief for DataPulse (an AI & Data Engineering briefing).\n"
        "Given these recent stories, produce:\n"
        "1. digestTitle: crisp 6-10 word headline capturing today's dominant theme.\n"
        "2. digestBullets: 4 concise, high-signal bullets (max 150 chars each) covering AI labs, data platforms, and engineering.\n"
        "3. interconnections: 3 to 5 cross-story connections that link 2 to 4 stories across DIFFERENT topics/vendors.\n"
        "   Each interconnection MUST have: title, theme (short 2-4 word label), explanation (1-2 sentences), storyIds (array of exact IDs from the list).\n"
        "Return strict JSON: {\"digestTitle\": \"...\", \"digestBullets\": [...], \"interconnections\": [{\"title\": \"...\", \"theme\": \"...\", \"explanation\": \"...\", \"storyIds\": [...]}]}\n\n"
        f"Stories:\n{json.dumps(digest_input, ensure_ascii=False)}"
    )
    syn_res, syn_model = call_gemini_json(synthesis_prompt, api_key)
    if syn_model:
        used_model = used_model or syn_model

    if not syn_res:
        return used_model, None, None, None

    digest_title = clean_html_text(str(syn_res.get("digestTitle") or "")) or None
    raw_bullets = syn_res.get("digestBullets")
    digest_bullets = (
        [clean_html_text(str(b)) for b in raw_bullets if clean_html_text(str(b))][:5]
        if isinstance(raw_bullets, list)
        else None
    )

    clean_conns: list[dict[str, Any]] = []
    raw_conns = syn_res.get("interconnections")
    if isinstance(raw_conns, list):
        for idx, c in enumerate(raw_conns[:5]):
            if not isinstance(c, dict):
                continue
            sids = [str(x) for x in (c.get("storyIds") or []) if str(x) in valid_ids]
            sids = list(dict.fromkeys(sids))[:4]
            if len(sids) < 2:
                continue
            topics = list(dict.fromkeys(valid_ids[sid]["topic"] for sid in sids))
            title = clean_html_text(str(c.get("title") or ""))
            theme = clean_html_text(str(c.get("theme") or "Cross-Ecosystem"))
            explanation = clean_html_text(str(c.get("explanation") or ""))
            if not title or not explanation:
                continue
            clean_conns.append(
                {
                    "id": f"ai-conn-{idx + 1}",
                    "title": title,
                    "theme": theme,
                    "explanation": explanation,
                    "storyIds": sids,
                    "topics": topics,
                }
            )

    return used_model, digest_title, digest_bullets if digest_bullets else None, clean_conns if len(clean_conns) >= 2 else None


def load_existing_stories(cutoff_dt: datetime) -> dict[str, dict[str, Any]]:
    if not OUTPUT_PATH.exists():
        return {}
    try:
        data = json.loads(OUTPUT_PATH.read_text(encoding="utf-8"))
    except Exception:
        return {}
    existing: dict[str, dict[str, Any]] = {}
    for st in data.get("stories") or []:
        if not isinstance(st, dict):
            continue
        url = st.get("url")
        topic = st.get("topic")
        pub_dt = parse_date(st.get("publishedAt"))
        if not is_safe_http_url(str(url or "")) or topic not in TOPICS or pub_dt is None:
            continue
        if pub_dt < cutoff_dt:
            continue
        sid = str(st.get("id") or make_story_id(url))
        existing[sid] = {
            "id": sid,
            "title": str(st.get("title") or ""),
            "url": str(url),
            "source": str(st.get("source") or TOPICS[topic]["label"]),
            "topic": topic,
            "publishedAt": pub_dt.strftime("%Y-%m-%dT%H:%M:%SZ"),
            "readTimeMinutes": int(st.get("readTimeMinutes") or 3),
            "summary": str(st.get("summary") or ""),
            "whyItMatters": str(st.get("whyItMatters") or ""),
            "tags": list(st.get("tags") or []),
            "interconnectionIds": [],
            "aiEnriched": bool(st.get("aiEnriched", False)),
        }
    return existing


def atomic_write_json(path: Path, payload: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_name = tempfile.mkstemp(prefix=".brief-", suffix=".tmp", dir=str(path.parent))
    try:
        with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as fh:
            json.dump(payload, fh, indent=2, ensure_ascii=False)
            fh.write("\n")
        os.replace(tmp_name, path)
    except Exception:
        try:
            os.unlink(tmp_name)
        except OSError:
            pass
        raise


def main() -> int:
    now_utc = datetime.now(timezone.utc)
    cutoff_dt = now_utc - timedelta(days=RETENTION_DAYS)

    existing_by_id = load_existing_stories(cutoff_dt)
    merged: dict[str, dict[str, Any]] = dict(existing_by_id)
    seen_headlines: set[str] = {normalize_headline(s["title"])[:80] for s in merged.values()}

    sources_attempted = 0
    sources_succeeded = 0
    newly_fetched = 0

    for topic in TOPIC_ORDER:
        for feed_cfg in TOPICS[topic]["feeds"]:
            sources_attempted += 1
            ok, items = fetch_feed(feed_cfg, topic)
            if ok:
                sources_succeeded += 1
            for item in items:
                pub_dt: datetime = item["published_dt"]
                if pub_dt < cutoff_dt:
                    continue
                sid = make_story_id(item["url"])
                norm_title = normalize_headline(item["title"])[:80]
                if sid in merged or norm_title in seen_headlines:
                    continue
                seen_headlines.add(norm_title)
                newly_fetched += 1
                merged[sid] = {
                    "id": sid,
                    "title": item["title"],
                    "url": item["url"],
                    "source": item["source"],
                    "topic": topic,
                    "publishedAt": pub_dt.strftime("%Y-%m-%dT%H:%M:%SZ"),
                    "readTimeMinutes": estimate_read_time(item["title"], item["raw_desc"]),
                    "summary": build_deterministic_summary(
                        item["title"], item["raw_desc"], item["source"], topic
                    ),
                    "whyItMatters": build_deterministic_why_it_matters(
                        item["title"], item["raw_desc"], topic
                    ),
                    "tags": detect_tags(item["title"], item["raw_desc"], topic),
                    "interconnectionIds": [],
                    "aiEnriched": False,
                    "_raw_desc": item["raw_desc"],
                }

    # Balance stories across all 7 topics so no noisy feed drowns the others
    by_topic: dict[str, list[dict[str, Any]]] = {t: [] for t in TOPIC_ORDER}
    for story in merged.values():
        by_topic[story["topic"]].append(story)

    balanced: list[dict[str, Any]] = []
    for t in TOPIC_ORDER:
        by_topic[t].sort(key=lambda s: s["publishedAt"], reverse=True)
        balanced.extend(by_topic[t][:MAX_PER_TOPIC])

    # Sort globally newest-first, then enforce total cap while preserving topic balance
    balanced.sort(key=lambda s: s["publishedAt"], reverse=True)
    if len(balanced) > MAX_TOTAL_STORIES:
        # Round-robin across topics so every topic retains fair representation
        selected: list[dict[str, Any]] = []
        selected_ids: set[str] = set()
        topic_queues = {t: list(by_topic[t][:MAX_PER_TOPIC]) for t in TOPIC_ORDER}
        while len(selected) < MAX_TOTAL_STORIES:
            added_any = False
            for t in TOPIC_ORDER:
                if topic_queues[t] and len(selected) < MAX_TOTAL_STORIES:
                    cand = topic_queues[t].pop(0)
                    if cand["id"] not in selected_ids:
                        selected.append(cand)
                        selected_ids.add(cand["id"])
                        added_any = True
            if not added_any:
                break
        balanced = sorted(selected, key=lambda s: s["publishedAt"], reverse=True)

    now_doha = now_utc.astimezone(DOHA_TZ)
    edition_date = now_doha.strftime("%Y-%m-%d")
    hour_12 = now_doha.strftime("%I").lstrip("0") or "12"
    edition_label = f"{now_doha.strftime('%b')} {now_doha.day}, {now_doha.year} · {hour_12}:{now_doha.strftime('%M %p')} Doha"

    api_key = (os.environ.get("GEMINI_API_KEY") or "").strip()
    ai_mode = "deterministic"
    ai_model: str | None = None
    digest_title: str | None = None
    digest_bullets: list[str] | None = None
    interconnections: list[dict[str, Any]] | None = None

    if api_key and balanced:
        used_model, ai_title, ai_bullets, ai_conns = enrich_with_gemini(balanced, api_key)
        if used_model:
            ai_mode = "gemini"
            ai_model = used_model
        digest_title = ai_title
        digest_bullets = ai_bullets
        interconnections = ai_conns

    if not interconnections:
        interconnections = detect_deterministic_interconnections(balanced)

    if not digest_title or not digest_bullets:
        det_title, det_bullets = build_deterministic_digest(balanced, interconnections, edition_label)
        digest_title = digest_title or det_title
        digest_bullets = digest_bullets or det_bullets

    # Wire interconnectionIds back onto referenced stories and strip internal fields
    conn_map: dict[str, list[str]] = {}
    for conn in interconnections:
        for sid in conn["storyIds"]:
            conn_map.setdefault(sid, []).append(conn["id"])

    topic_counts = {t: 0 for t in TOPIC_ORDER}
    clean_stories: list[dict[str, Any]] = []
    for st in balanced:
        topic_counts[st["topic"]] += 1
        clean_stories.append(
            {
                "id": st["id"],
                "title": st["title"],
                "url": st["url"],
                "source": st["source"],
                "topic": st["topic"],
                "publishedAt": st["publishedAt"],
                "readTimeMinutes": st["readTimeMinutes"],
                "summary": st["summary"],
                "whyItMatters": st["whyItMatters"],
                "tags": st["tags"],
                "interconnectionIds": conn_map.get(st["id"], []),
                "aiEnriched": bool(st.get("aiEnriched", False)),
            }
        )

    payload: dict[str, Any] = {
        "meta": {
            "generatedAt": now_utc.strftime("%Y-%m-%dT%H:%M:%SZ"),
            "editionDate": edition_date,
            "editionLabel": edition_label,
            "aiMode": ai_mode,
            **({"aiModel": ai_model} if ai_model else {}),
            "totalStories": len(clean_stories),
            "topicCounts": topic_counts,
            "sourcesSucceeded": sources_succeeded,
            "sourcesAttempted": sources_attempted,
        },
        "digestTitle": digest_title,
        "digestBullets": digest_bullets,
        "interconnections": interconnections,
        "stories": clean_stories,
    }

    atomic_write_json(OUTPUT_PATH, payload)
    print(
        f"[ok] DataPulse brief updated: {len(clean_stories)} stories "
        f"({newly_fetched} new), {len(interconnections)} interconnections, "
        f"{sources_succeeded}/{sources_attempted} feeds succeeded, mode={ai_mode}."
    )
    print(f"[ok] Topic counts: {json.dumps(topic_counts)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
