"""Build the 2-page résumé PDF (public/resume_sulaiman.pdf).

    python scripts/build-resume.py

Needs fpdf2 (`pip install fpdf2`) and Calibri (C:/Windows/Fonts). The 4-page CV
(public/cv_sulaiman.pdf) is a PDF export of the "Full (4 pages)" tab of the
"Sulaiman Khan — Resume" Claude doc; keep both in step when facts change.
Facts policy: only real numbers from the projects (see CLAUDE.md).
"""

from pathlib import Path

from fpdf import FPDF

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "resume_sulaiman.pdf"
FONTS = Path("C:/Windows/Fonts")

INK = (20, 20, 20)
GREY = (90, 90, 90)
RULE = (120, 120, 120)
LINK = (0, 70, 140)

HEADER = {
    "name": "SULAIMAN KHAN",
    "role": "Backend Software Engineer",
    "contact": "Lucknow, India  |  sulaimanclass12b@gmail.com  |  +91 83186 83295",
    "links": [
        ("www.sulaimankhan.site", "https://www.sulaimankhan.site"),
        ("github.com/sulaimankhan8", "https://github.com/sulaimankhan8"),
        ("linkedin.com/in/suleman-khan-b4ab2b275", "https://www.linkedin.com/in/suleman-khan-b4ab2b275"),
    ],
}

SUMMARY = (
    "Backend Software Engineer specializing in distributed real-time systems, payment infrastructure and "
    "queue-driven architectures with Node.js, TypeScript, Redis and PostgreSQL. Designed payment systems "
    "processing 32,000+ production transactions in four months, co-led nine production products built for "
    "300,000+ monthly users, shipped an open-source offline reader app with 1,000+ downloads, and load-tested "
    "a distributed messaging platform to approximately 16,000 messages per second."
)

SKILLS = [
    ("Languages:", "TypeScript, JavaScript, Python, Go, SQL, C++, Bash"),
    ("Backend:", "Node.js, Express.js, FastAPI, REST APIs, Socket.IO, WebSockets, JWT, OAuth"),
    ("Databases & Queues:", "PostgreSQL, MongoDB, Redis, Redis Streams, BullMQ, Drizzle ORM"),
    ("Mobile & Desktop:", "Capacitor (Android, iOS), Wails (Windows, Go), gomobile, Bluetooth Low Energy (BLE) mesh"),
    ("Cloud, DevOps & Testing:", "Docker, AWS, GitHub Actions, CI/CD, Nginx, Artillery, k6, Jest, E2E testing"),
    ("Frontend & Payments:", "React, Next.js, Tailwind CSS, Progressive Web Apps (PWA), Cashfree, Razorpay"),
]

EXPERIENCE = [
    {
        "title": "Backend Developer — Techdock Labs",
        "dates": "April 2026 – Present",
        "bullets": [
            "Develop backend systems for multiple production applications, including a creator collaboration platform.",
            "Design and maintain CI/CD pipelines, Docker deployments, production monitoring, REST API design and "
            "performance optimization.",
        ],
    },
    {
        "title": "Full-Stack Developer & Project Co-Lead — Docnish",
        "dates": "June 2025 – December 2025",
        "meta": "Promoted from intern to full-time  |  www.docnish.com",
        "bullets": [
            "Architected the backend and frontend from scratch for a platform designed for 5,000+ concurrent and "
            "300,000+ monthly users.",
            "Designed the complete Cashfree and Razorpay payment infrastructure, processing 32,000+ production "
            "payments in four months, including secured server-to-server payment flows.",
            "Co-led engineering across nine production products (booking, CRM, CMS, search, orders); implemented "
            "load, unit and end-to-end testing; automated deployments with Docker, GitHub Actions CI/CD and AWS.",
        ],
    },
]

PROJECTS = [
    {
        "title": "Distributed Real-Time Communication Platform",
        "url": ("demodiscord.vercel.app", "https://demodiscord.vercel.app/"),
        "meta": "Node.js, Socket.IO, Redis Streams, BullMQ, PostgreSQL, Mediasoup, Docker",
        "bullets": [
            "Built a horizontally scalable chat, voice and video platform: Redis Pub/Sub fan-out across instances, "
            "Redis Streams as a write-ahead log, BullMQ workers with a dead-letter queue; sustained ~16,000 messages "
            "per second in Artillery load tests.",
            "Engineered an offline Bluetooth Low Energy (BLE) mesh with end-to-end encryption: signed messages relay "
            "phone-to-phone up to 7 hops, 99.7% delivery in a simulated 50-phone mesh; shipped as website, Android, "
            "iOS and Windows apps from one codebase.",
        ],
    },
    {
        "title": "Netz — Interactive Mathematics Learning Platform (Founder)",
        "url": ("netzmath.vercel.app", "https://netzmath.vercel.app/"),
        "meta": "Next.js, ONNX Runtime Web, Supabase, PostgreSQL, PWA  |  August 2024 – Present",
        "bullets": [
            "Founded and operate solo; 5,000+ monthly users at peak; 34 numerical-method solvers with step-by-step "
            "working, iteration tables and plots.",
            "Built a handwriting whiteboard that recognizes and evaluates handwritten mathematics using three "
            "on-device ONNX models.",
        ],
    },
    {
        "title": "InkShelfs — Offline Web Novel & Manga Reader",
        "url": ("inkshelfs.vercel.app", "https://inkshelfs.vercel.app/"),
        "meta": "Go, Wails, gomobile, Android (Java), WebView2  |  January 2026 – Present",
        "bullets": [
            "Built and shipped a free, open-source Windows and Android app with 1,000+ downloads that saves web "
            "novels and manga for offline reading, with a built-in reader, EPUB export and library backup.",
            "One Go core powers both apps (Wails, gomobile): 29 supported sites (17 novel, 12 manga) via per-site parser "
            "profiles, a download queue with pause and resume, and updates that fetch only new chapters.",
        ],
    },
    {
        "title": "ClinchSign — E-Signature & Document Workflow Platform",
        "url": ("github.com/sulaimankhan8/Signaturly", "https://github.com/sulaimankhan8/Signaturly"),
        "meta": "Node.js, Express, MongoDB, React, Razorpay, Docker",
        "bullets": [
            "Built an India-first digital-signature platform: sealed PDFs with a chained audit log, English and Hindi "
            "signing, team workspaces with role-based access control, public API with webhooks and Razorpay billing; "
            "525 server tests and 56 browser end-to-end tests.",
        ],
    },
]

LEADERSHIP = [
    "Co-founder and Team Lead, Binary Battalions coding club, Integral University — Top 5, internal Smart India "
    "Hackathon 2025.",
    "Team Lead, ASA — Semi-finalist, HackFiesta 6.0 (IIIT Lucknow); organizer and question setter, Integral "
    "Prompt War 1.0.",
]

EDUCATION = [
    "Bachelor of Computer Applications (BCA), Integral University, Lucknow — 2023–2026",
    "ISC (93.75%, 2021) and ICSE (92.00%, 2019), City Montessori School",
]

LINE = 13  # pt, body line height


class Resume(FPDF):
    def __init__(self):
        super().__init__(unit="pt", format="A4")
        self.add_font("Calibri", "", str(FONTS / "calibri.ttf"))
        self.add_font("Calibri", "B", str(FONTS / "calibrib.ttf"))
        self.set_margins(45.35, 40, 45.35)
        self.set_auto_page_break(True, 40)
        self.set_title("Sulaiman Khan — Résumé")
        self.set_author("Sulaiman Khan")
        self.set_text_color(*INK)

    def font(self, size, bold=False, color=INK):
        self.set_font("Calibri", "B" if bold else "", size)
        self.set_text_color(*color)

    def section(self, title):
        if self.get_y() + 60 > self.h - self.b_margin:
            self.add_page()
        self.ln(8)
        self.font(12.5, bold=True)
        self.cell(0, 15, title, new_x="LMARGIN", new_y="NEXT")
        self.set_draw_color(*RULE)
        self.set_line_width(0.57)
        y = self.get_y()
        self.line(self.l_margin, y, self.w - self.r_margin, y)
        self.ln(4)

    def bullet(self, text):
        self.font(10)
        self.set_x(self.l_margin + 8.5)
        self.multi_cell(0, LINE, "•  " + text, align="J", new_x="LMARGIN", new_y="NEXT")

    def entry(self, title, right=None, link=None, meta=None, bullets=()):
        if self.get_y() + 50 > self.h - self.b_margin:
            self.add_page()
        y = self.get_y() + 2
        self.set_y(y)
        self.font(11, bold=True)
        self.cell(0, 14, title)
        if right:
            self.font(10, color=GREY)
            self.set_xy(self.l_margin, y)
            self.cell(0, 14, right, align="R", link=link or "")
        self.set_xy(self.l_margin, y + 14)
        if meta:
            self.font(9.5, color=GREY)
            self.cell(0, LINE, meta, new_x="LMARGIN", new_y="NEXT")
        for b in bullets:
            self.bullet(b)


def build():
    pdf = Resume()
    pdf.add_page()

    pdf.font(20, bold=True)
    pdf.cell(0, 24, HEADER["name"], align="C", new_x="LMARGIN", new_y="NEXT")
    pdf.font(11)
    pdf.cell(0, 16, HEADER["role"], align="C", new_x="LMARGIN", new_y="NEXT")
    pdf.font(9.5, color=GREY)
    pdf.cell(0, 14, HEADER["contact"], align="C", new_x="LMARGIN", new_y="NEXT")

    sep = "  |  "
    widths = [pdf.get_string_width(t) for t, _ in HEADER["links"]]
    total = sum(widths) + pdf.get_string_width(sep) * (len(widths) - 1)
    x = (pdf.w - total) / 2
    y = pdf.get_y()
    for i, (text, url) in enumerate(HEADER["links"]):
        if i:
            pdf.set_text_color(*GREY)
            pdf.set_xy(x, y)
            pdf.cell(pdf.get_string_width(sep), 14, sep)
            x += pdf.get_string_width(sep)
        pdf.set_text_color(*LINK)
        pdf.set_xy(x, y)
        pdf.cell(widths[i], 14, text, link=url)
        x += widths[i]
    pdf.set_xy(pdf.l_margin, y + 14)

    pdf.section("PROFESSIONAL SUMMARY")
    pdf.font(10)
    pdf.multi_cell(0, LINE, SUMMARY, align="J", new_x="LMARGIN", new_y="NEXT")

    pdf.section("TECHNICAL SKILLS")
    for label, value in SKILLS:
        pdf.font(10, bold=True)
        pdf.cell(124.7, LINE, label)
        pdf.font(10)
        pdf.multi_cell(0, LINE, value, new_x="LMARGIN", new_y="NEXT")

    pdf.section("PROFESSIONAL EXPERIENCE")
    for job in EXPERIENCE:
        pdf.entry(job["title"], job["dates"], meta=job.get("meta"), bullets=job["bullets"])
        pdf.ln(2)

    pdf.section("PROJECTS")
    for p in PROJECTS:
        text, url = p["url"]
        pdf.entry(p["title"], text, link=url, meta=p["meta"], bullets=p["bullets"])
        pdf.ln(2)

    pdf.section("LEADERSHIP & ACHIEVEMENTS")
    for b in LEADERSHIP:
        pdf.bullet(b)

    pdf.section("EDUCATION")
    for b in EDUCATION:
        pdf.bullet(b)

    pdf.output(str(OUT))
    print(f"wrote {OUT.relative_to(ROOT)} ({pdf.pages_count} pages)")


if __name__ == "__main__":
    build()
