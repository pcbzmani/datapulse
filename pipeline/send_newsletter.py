#!/usr/bin/env python3
"""
DataPulse Morning Newsletter Generator & Sender (Stdlib-Only)
Reads public/data/brief.json, renders a responsive table-safe HTML morning
newsletter to public/data/newsletter-latest.html, and optionally delivers it
via Resend API or SMTP (e.g., Gmail App Password).
"""

from __future__ import annotations

import argparse
import html
import json
import os
import smtplib
import ssl
import sys
import tempfile
import urllib.parse
import urllib.request
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent.parent
BRIEF_PATH = ROOT_DIR / "public" / "data" / "brief.json"
NEWSLETTER_PATH = ROOT_DIR / "public" / "data" / "newsletter-latest.html"

DEFAULT_SITE_URL = "https://pcbzmani.github.io/datapulse/"

TOPIC_META: dict[str, dict[str, str]] = {
    "openai": {"label": "OpenAI", "bg": "#ecfdf5", "fg": "#047857"},
    "claude": {"label": "Anthropic Claude", "bg": "#fff7ed", "fg": "#c2410c"},
    "gemini": {"label": "Google Gemini", "bg": "#eff6ff", "fg": "#1d4ed8"},
    "databricks": {"label": "Databricks", "bg": "#fef2f2", "fg": "#b91c1c"},
    "snowflake": {"label": "Snowflake", "bg": "#ecfeff", "fg": "#0e7490"},
    "graph": {"label": "Neo4j & Graph", "bg": "#f5f3ff", "fg": "#6d28d9"},
    "data-eng": {"label": "Data Eng Blogs", "bg": "#f1f5f9", "fg": "#334155"},
}
TOPIC_ORDER = ["openai", "claude", "gemini", "databricks", "snowflake", "graph", "data-eng"]


def safe_url(url: str) -> str:
    try:
        parsed = urllib.parse.urlsplit((url or "").strip())
        if parsed.scheme in ("http", "https") and parsed.netloc:
            return url.strip()
    except ValueError:
        pass
    return DEFAULT_SITE_URL


def google_ai_mode_url(story: dict[str, Any]) -> str:
    topic_label = TOPIC_META.get(story.get("topic", ""), {}).get("label", "AI & Data")
    prompt = (
        f"Explain the technical implications for a Data & AI Engineer of this {topic_label} story: "
        f"\"{story.get('title', '')}\" ({story.get('source', '')}). "
        f"Summary: {story.get('summary', '')}"
    )
    return "https://www.google.com/search?udm=50&q=" + urllib.parse.quote_plus(prompt[:420])


def render_newsletter_html(brief: dict[str, Any], site_url: str) -> str:
    meta = brief.get("meta") or {}
    edition_label = html.escape(str(meta.get("editionLabel") or "Morning Edition"))
    digest_title = html.escape(str(brief.get("digestTitle") or "DataPulse Morning Brief"))
    bullets = brief.get("digestBullets") or []
    interconnections = brief.get("interconnections") or []
    stories = brief.get("stories") or []
    stories_by_id = {s["id"]: s for s in stories if isinstance(s, dict) and s.get("id")}

    bullet_rows = []
    for b in bullets[:5]:
        bullet_rows.append(
            f'<tr><td style="padding:6px 0;font-size:14px;line-height:1.55;color:#1e293b;">'
            f'<span style="color:#0284c7;font-weight:700;margin-right:8px;">&#8226;</span>'
            f'{html.escape(str(b))}</td></tr>'
        )

    conn_blocks = []
    for conn in interconnections[:4]:
        theme = html.escape(str(conn.get("theme") or "Cross-Ecosystem"))
        ctitle = html.escape(str(conn.get("title") or ""))
        expl = html.escape(str(conn.get("explanation") or ""))
        linked_titles = []
        for sid in conn.get("storyIds") or []:
            st = stories_by_id.get(sid)
            if st:
                tlabel = html.escape(TOPIC_META.get(st["topic"], {}).get("label", st["topic"]))
                surl = html.escape(safe_url(st["url"]), quote=True)
                stitle = html.escape(st["title"])
                linked_titles.append(
                    f'<li style="margin:4px 0;font-size:13px;line-height:1.45;color:#334155;">'
                    f'<strong>{tlabel}:</strong> '
                    f'<a href="{surl}" style="color:#0369a1;text-decoration:none;">{stitle}</a></li>'
                )
        linked_html = (
            f'<ul style="margin:8px 0 0 18px;padding:0;">{"".join(linked_titles)}</ul>'
            if linked_titles
            else ""
        )
        conn_blocks.append(
            f'<table role="presentation" width="100%" cellspacing="0" cellpadding="0" '
            f'style="margin-bottom:12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;">'
            f'<tr><td style="padding:14px 16px;">'
            f'<span style="display:inline-block;padding:2px 8px;border-radius:999px;background:#e0f2fe;'
            f'color:#0369a1;font-size:11px;font-weight:600;letter-spacing:0.02em;">{theme}</span>'
            f'<div style="margin-top:6px;font-size:15px;font-weight:700;color:#0f172a;line-height:1.35;">{ctitle}</div>'
            f'<div style="margin-top:4px;font-size:13px;line-height:1.55;color:#475569;">{expl}</div>'
            f'{linked_html}'
            f'</td></tr></table>'
        )

    topic_sections = []
    for topic in TOPIC_ORDER:
        t_stories = [s for s in stories if s.get("topic") == topic][:3]
        if not t_stories:
            continue
        t_info = TOPIC_META[topic]
        cards = []
        for st in t_stories:
            st_url = html.escape(safe_url(st.get("url", "")), quote=True)
            ai_url = html.escape(google_ai_mode_url(st), quote=True)
            title = html.escape(str(st.get("title") or ""))
            source = html.escape(str(st.get("source") or t_info["label"]))
            summary = html.escape(str(st.get("summary") or ""))
            why = html.escape(str(st.get("whyItMatters") or ""))
            pub_date = html.escape(str(st.get("publishedAt") or "")[:10])

            cards.append(
                f'<table role="presentation" width="100%" cellspacing="0" cellpadding="0" '
                f'style="margin-bottom:12px;background:#ffffff;border:1px solid #e2e8f0;border-radius:10px;">'
                f'<tr><td style="padding:16px;">'
                f'<div style="font-size:12px;color:#64748b;margin-bottom:6px;">'
                f'<strong style="color:#334155;">{source}</strong> &middot; {pub_date}</div>'
                f'<div style="font-size:16px;font-weight:700;line-height:1.35;margin-bottom:8px;">'
                f'<a href="{st_url}" style="color:#0f172a;text-decoration:none;">{title}</a></div>'
                f'<div style="font-size:14px;line-height:1.55;color:#334155;margin-bottom:10px;">{summary}</div>'
                f'<div style="background:#f8fafc;border-left:3px solid {t_info["fg"]};padding:8px 10px;'
                f'font-size:13px;line-height:1.5;color:#1e293b;margin-bottom:12px;">'
                f'<strong>Why it matters:</strong> {why}</div>'
                f'<table role="presentation" cellspacing="0" cellpadding="0"><tr>'
                f'<td style="padding-right:10px;">'
                f'<a href="{st_url}" style="display:inline-block;padding:8px 12px;background:#0f172a;'
                f'color:#ffffff;font-size:12px;font-weight:600;text-decoration:none;border-radius:6px;">'
                f'Read Article &#8599;</a></td>'
                f'<td>'
                f'<a href="{ai_url}" style="display:inline-block;padding:8px 12px;background:#eff6ff;'
                f'color:#1d4ed8;border:1px solid #bfdbfe;font-size:12px;font-weight:600;'
                f'text-decoration:none;border-radius:6px;">Ask Google AI Mode</a></td>'
                f'</tr></table>'
                f'</td></tr></table>'
            )

        topic_sections.append(
            f'<div style="margin:24px 0 10px 0;">'
            f'<span style="display:inline-block;padding:4px 10px;border-radius:999px;'
            f'background:{t_info["bg"]};color:{t_info["fg"]};font-size:12px;font-weight:700;">'
            f'{html.escape(t_info["label"])}</span></div>'
            f'{"".join(cards)}'
        )

    safe_site = html.escape(safe_url(site_url), quote=True)
    interconnections_section = ""
    if conn_blocks:
        interconnections_section = (
            f'<tr><td style="padding:20px 24px 8px 24px;">'
            f'<div style="font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;'
            f'color:#0284c7;margin-bottom:10px;">Interconnections Spotlight</div>'
            f'{"".join(conn_blocks)}'
            f'</td></tr>'
        )

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>DataPulse Morning Brief — {edition_label}</title>
</head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f1f5f9;padding:20px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;background-color:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e2e8f0;">
          <!-- Header -->
          <tr>
            <td style="background-color:#0f172a;padding:24px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td>
                    <div style="font-size:20px;font-weight:800;color:#ffffff;letter-spacing:-0.02em;">DataPulse</div>
                    <div style="font-size:12px;color:#94a3b8;margin-top:4px;">Daily AI &amp; Data Engineering Brief &middot; {edition_label}</div>
                  </td>
                  <td align="right" valign="middle">
                    <a href="{safe_site}" style="display:inline-block;padding:8px 12px;background:#1e293b;color:#38bdf8;font-size:12px;font-weight:600;text-decoration:none;border-radius:8px;border:1px solid #334155;">Open Web App</a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Morning Executive Brief -->
          <tr>
            <td style="padding:24px 24px 8px 24px;">
              <div style="font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#0284c7;margin-bottom:6px;">Morning Executive Brief</div>
              <h1 style="margin:0 0 12px 0;font-size:21px;line-height:1.3;color:#0f172a;">{digest_title}</h1>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:12px 16px;">
                {"".join(bullet_rows)}
              </table>
            </td>
          </tr>

          <!-- Interconnections -->
          {interconnections_section}

          <!-- Top Stories by Topic -->
          <tr>
            <td style="padding:12px 24px 24px 24px;">
              <div style="font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#64748b;margin-top:8px;">Today&apos;s Top Stories</div>
              {"".join(topic_sections)}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:18px 24px;text-align:center;font-size:12px;color:#64748b;line-height:1.6;">
              <div>Read all {int(meta.get("totalStories") or len(stories))} curated stories &amp; explore interactive follow-ups on <a href="{safe_site}" style="color:#0284c7;font-weight:600;text-decoration:none;">DataPulse</a>.</div>
              <div style="margin-top:6px;">Curated by <a href="https://manikandanmuthiah.com/" style="color:#475569;text-decoration:underline;">Manikandan Muthiah</a> &middot; <a href="https://manikandanmuthiah.netlify.app/" style="color:#475569;text-decoration:underline;">Netlify Mirror</a></div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
"""


def render_plain_text(brief: dict[str, Any], site_url: str) -> str:
    meta = brief.get("meta") or {}
    lines = [
        f"DataPulse — {meta.get('editionLabel', 'Morning Brief')}",
        "=" * 56,
        str(brief.get("digestTitle") or "Morning Executive Brief"),
        "",
    ]
    for b in brief.get("digestBullets") or []:
        lines.append(f"- {b}")
    lines.append("")
    if brief.get("interconnections"):
        lines.append("INTERCONNECTIONS SPOTLIGHT")
        for c in brief["interconnections"][:4]:
            lines.append(f"* [{c.get('theme')}] {c.get('title')}: {c.get('explanation')}")
        lines.append("")
    lines.append("TOP STORIES")
    for st in (brief.get("stories") or [])[:14]:
        tlabel = TOPIC_META.get(st.get("topic", ""), {}).get("label", st.get("topic", ""))
        lines.append(f"[{tlabel}] {st.get('title')} ({st.get('source')})")
        lines.append(f"  {st.get('summary')}")
        lines.append(f"  Read: {st.get('url')}")
        lines.append("")
    lines.append(f"Full interactive brief: {site_url}")
    return "\n".join(lines)


def atomic_write_text(path: Path, content: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_name = tempfile.mkstemp(prefix=".newsletter-", suffix=".tmp", dir=str(path.parent))
    try:
        with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as fh:
            fh.write(content)
        os.replace(tmp_name, path)
    except Exception:
        try:
            os.unlink(tmp_name)
        except OSError:
            pass
        raise


def parse_recipients(raw: str) -> list[str]:
    return [addr.strip() for addr in raw.split(",") if addr.strip() and "@" in addr]


def send_via_resend(
    api_key: str,
    sender: str,
    recipients: list[str],
    subject: str,
    html_body: str,
    text_body: str,
) -> None:
    payload = {
        "from": sender,
        "to": recipients,
        "subject": subject,
        "html": html_body,
        "text": text_body,
    }
    req = urllib.request.Request(
        "https://api.resend.com/emails",
        data=json.dumps(payload).encode("utf-8"),
        method="POST",
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "User-Agent": "DataPulseNewsletter/1.0",
        },
    )
    ctx = ssl.create_default_context()
    with urllib.request.urlopen(req, timeout=20, context=ctx) as resp:
        resp_body = resp.read().decode("utf-8", errors="replace")
        print(f"[ok] Resend email sent ({resp.status}): {resp_body[:160]}")


def send_via_smtp(
    host: str,
    port: int,
    user: str,
    password: str,
    sender: str,
    recipients: list[str],
    subject: str,
    html_body: str,
    text_body: str,
) -> None:
    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = sender
    msg["To"] = ", ".join(recipients)
    msg.attach(MIMEText(text_body, "plain", "utf-8"))
    msg.attach(MIMEText(html_body, "html", "utf-8"))

    ctx = ssl.create_default_context()
    with smtplib.SMTP(host, port, timeout=25) as server:
        server.ehlo()
        server.starttls(context=ctx)
        server.ehlo()
        server.login(user, password)
        server.sendmail(user, recipients, msg.as_string())
    print(f"[ok] SMTP newsletter sent via {host}:{port} to {len(recipients)} recipient(s).")


def main() -> int:
    parser = argparse.ArgumentParser(description="Render and optionally send the DataPulse morning newsletter.")
    parser.add_argument("--dry-run", action="store_true", help="Only render HTML preview; skip email delivery.")
    args = parser.parse_args()

    if not BRIEF_PATH.exists():
        print(f"[error] Brief JSON not found at {BRIEF_PATH}. Run fetch_and_summarize.py first.", file=sys.stderr)
        return 1

    brief = json.loads(BRIEF_PATH.read_text(encoding="utf-8"))
    site_url = (os.environ.get("SITE_URL") or DEFAULT_SITE_URL).strip()
    html_body = render_newsletter_html(brief, site_url)
    text_body = render_plain_text(brief, site_url)
    atomic_write_text(NEWSLETTER_PATH, html_body)
    print(f"[ok] Wrote newsletter preview to {NEWSLETTER_PATH}")

    if args.dry_run:
        print("[info] --dry-run enabled; skipping email delivery.")
        return 0

    recipients = parse_recipients(os.environ.get("NEWSLETTER_TO") or "")
    if not recipients:
        print("[info] NEWSLETTER_TO not configured; skipping email delivery cleanly.")
        return 0

    edition_label = (brief.get("meta") or {}).get("editionLabel") or "Morning Brief"
    subject = f"DataPulse Brief — {edition_label.split(' · ')[0]}"

    resend_key = (os.environ.get("RESEND_API_KEY") or "").strip()
    if resend_key:
        sender = (os.environ.get("NEWSLETTER_FROM") or "DataPulse <onboarding@resend.dev>").strip()
        send_via_resend(resend_key, sender, recipients, subject, html_body, text_body)
        return 0

    smtp_user = (os.environ.get("SMTP_USER") or "").strip()
    smtp_pass = (os.environ.get("SMTP_PASS") or "").strip()
    if smtp_user and smtp_pass:
        smtp_host = (os.environ.get("SMTP_HOST") or "smtp.gmail.com").strip()
        smtp_port = int((os.environ.get("SMTP_PORT") or "587").strip())
        sender = (os.environ.get("NEWSLETTER_FROM") or f"DataPulse Brief <{smtp_user}>").strip()
        send_via_smtp(smtp_host, smtp_port, smtp_user, smtp_pass, sender, recipients, subject, html_body, text_body)
        return 0

    print("[info] Neither RESEND_API_KEY nor SMTP_USER/SMTP_PASS configured; skipping email delivery cleanly.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
