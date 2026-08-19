#!/usr/bin/env python3
"""Generate 2,000 synthetic CVs in the same style as the sample QA/banking CVs."""

from __future__ import annotations

import random
from pathlib import Path

OUT_DIR = Path(__file__).resolve().parents[1] / "CV" / "generated-2000"
COUNT = 2000

FIRST = [
    "Ahmed", "Mohamed", "Mahmoud", "Omar", "Youssef", "Karim", "Hassan", "Ali",
    "Tarek", "Amr", "Mostafa", "Ibrahim", "Khaled", "Hossam", "Sherif", "Walid",
    "Adel", "Nader", "Samir", "Fady", "Ramy", "Bassem", "Hany", "Osama",
    "Fatma", "Nour", "Salma", "Mariam", "Aya", "Sara", "Hana", "Dina",
    "Heba", "Yasmin", "Nada", "Lina", "Farida", "Layla", "Rana", "Mona",
    "Menna", "Gehad", "Nermeen", "Esraa", "Yara", "Malak", "Jana", "Reem",
    "Abdelaziz", "Abdallah", "Mustafa", "Ziad", "Seif", "Marwan", "Hussein",
    "Nourhan", "Salma", "Nadine", "Farah", "Habiba", "Amina", "Shahd",
]

LAST = [
    "Hassan", "Ibrahim", "Farouk", "Mansour", "Saleh", "Nassar", "Radwan",
    "Fouad", "Zaki", "El-Sayed", "Mostafa", "Kamal", "Sherif", "Adel",
    "Hegazy", "Saad", "Lotfy", "Refaat", "Elsisi", "Ashry", "Mahmoud",
    "Abdou", "Yusuf", "Ali", "Omar", "Fathy", "Gaber", "Soliman", "Naguib",
    "Wahba", "Kamel", "Rashed", "Ezzat", "Shawky", "Metwally", "Barakat",
    "El-Masry", "El-Shazly", "Abdelrahman", "Hamdy", "Sami", "Tawfik",
    "Khalil", "Nasr", "Helmy", "Ghanem", "Fahmy", "Sadek", "Amin",
]

CITIES = ["Cairo, Egypt", "Giza, Egypt", "Alexandria, Egypt", "New Cairo, Egypt", "6th of October, Egypt"]

TITLES = [
    ("Software Test Engineer", "Junior"),
    ("Software Testing Engineer", "Junior"),
    ("QA Engineer", "Mid"),
    ("Software Quality Assurance Engineer", "Mid"),
    ("Senior Quality Control Engineer", "Senior"),
    ("Senior Software Tester", "Senior"),
    ("QA Team Lead", "Lead"),
    ("Test Automation Engineer", "Mid"),
    ("Performance Test Engineer", "Mid"),
    ("Mobile Test Engineer", "Junior"),
    ("Core Banking QA Analyst", "Senior"),
    ("Digital Banking QA Specialist", "Mid"),
]

EMPLOYERS = [
    "National Bank of Egypt", "Commercial International Bank", "QNB Alahli",
    "Suez Canal Bank", "Banque Misr", "Alex Bank", "HSBC Egypt",
    "Path Solutions", "IST Networks", "Valeo", "Vodafone Egypt",
    "Raya", "IBM Egypt", "ITWorx", "EFinance", "Fawry", "Paymob",
    "Information Technology Institute (ITI)", "Thiqah Business Services",
    "Genux Soft", "AlameenSoft", "Rasan",
]

UNIS = [
    "Cairo University", "Ain Shams University", "Helwan University",
    "Alexandria University", "Mansoura University", "Zagazig University",
    "Misr University for Science and Technology", "German University in Cairo",
    "British University in Egypt", "Arab Academy for Science and Technology",
]

DEGREES = [
    "Bachelor of Computer Science",
    "Bachelor of Information Systems",
    "Bachelor of Business Administration - Information Systems",
    "Bachelor of Computer and Artificial Intelligence",
    "Bachelor of Engineering - Computer",
    "Bachelor of Commerce - Accounting",
]

CERTS = [
    "ISTQB Certified Tester Foundation Level (CTFL-V4)",
    "ISTQB Agile Tester (CTFL-AT)",
    "ISTQB Mobile Application Testing (CT-MAT)",
    "ISTQB Performance Testing (CT-PT)",
    "ISTQB Test Automation Engineer",
    "Certified Scrum Master",
    "AWS Cloud Practitioner",
]

SKILL_BLOCKS = [
    [
        "Manual Testing, Test Case Design, Bug Reporting, Regression Testing",
        "Selenium WebDriver, TestNG, Maven, Page Object Model",
        "API Testing: Postman, RestAssured",
        "Performance Testing: JMeter",
        "SQL Server, MySQL, Git, Jira, Azure DevOps",
        "Agile / Scrum, ISTQB, CMMI",
    ],
    [
        "Core Banking testing, Customer Services Management, UAT packs",
        "PL/SQL, backend procedure testing, Release Notes",
        "Azure DevOps, TFS, Target Process, SVN",
        "System, acceptance, and regression testing",
        "IVR, Web, Mobile, WhatsApp channel testing",
        "Accounting application and CSM module testing",
    ],
    [
        "Cypress, Selenium, Robot Framework, GitHub Actions",
        "API automation, JWT, GraphQL, RestAssured",
        "Jenkins, Docker, CI/CD pipelines",
        "Mobile testing with Appium, ISTQB MAT",
        "Security testing basics, OWASP awareness",
        "Java, Python, SQL, JavaScript",
    ],
]

PROJECTS = [
    "Guru99 Banking - manual test cases for login, fund transfer, and account creation.",
    "SauceDemo E2E Automation - Selenium, Java, TestNG, Page Object Model.",
    "REST API Automation Framework - RestAssured CRUD and authentication suites.",
    "nopCommerce Performance Testing - JMeter spike, stress, and endurance tests.",
    "Learning Hub Agile delivery - 6 sprints, traceability matrix, 50+ test cases.",
    "Mobile banking regression pack - Android/iOS smoke and compatibility tests.",
    "Core Banking CSM module - UAT, regression, and PL/SQL backend verification.",
    "Digital onboarding journey - KYC document upload, OCR, and status workflow tests.",
]

SOFT = [
    "Communication, teamwork, problem-solving, time management",
    "Analytical thinking, stakeholder updates, attention to detail",
    "Client-facing communication, presentations, adaptability",
]


def pdf_escape(text: str) -> str:
    return text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def wrap(text: str, width: int = 92) -> list[str]:
    words = text.split()
    lines: list[str] = []
    current = ""
    for word in words:
        trial = f"{current} {word}".strip()
        if len(trial) <= width:
            current = trial
        else:
            if current:
                lines.append(current)
            current = word
    if current:
        lines.append(current)
    return lines or [""]


def build_cv_lines(rng: random.Random, idx: int) -> tuple[str, list[str]]:
    first = rng.choice(FIRST)
    last = rng.choice(LAST)
    mid = rng.choice(["", "A.", "M.", "H.", "S.", first[0] + "."])
    name = f"{first} {mid} {last}".replace("  ", " ").strip()
    title, band = rng.choice(TITLES)
    city = rng.choice(CITIES)
    email = f"{first}.{last}{idx:04d}@bankmail.example".lower().replace(" ", "")
    phone = f"+20 1{rng.randint(0, 2)}{rng.randint(0, 9)} {rng.randint(100, 999)} {rng.randint(1000, 9999)}"
    years = {"Junior": rng.randint(1, 3), "Mid": rng.randint(4, 7), "Senior": rng.randint(8, 12), "Lead": rng.randint(10, 16)}[band]
    uni = rng.choice(UNIS)
    degree = rng.choice(DEGREES)
    grad = 2024 - years - rng.randint(0, 2)
    employer = rng.choice(EMPLOYERS)
    prev = rng.choice([e for e in EMPLOYERS if e != employer])
    skills = rng.choice(SKILL_BLOCKS)
    certs = rng.sample(CERTS, k=rng.randint(2, 4))
    projects = rng.sample(PROJECTS, k=3)
    iti = rng.random() < 0.45

    lines: list[str] = [
        name,
        title,
        f"{city}  |  {phone}  |  {email}",
        "",
        "Profile",
        f"Detail-oriented {title.lower()} with {years}+ years in software testing, quality assurance,",
        "and digital delivery. Experienced in writing test cases, identifying defects, executing test",
        "plans, and working with Selenium, Postman, and JMeter to ensure functionality and performance.",
        "",
        "Education",
    ]
    if iti:
        lines += [
            "Oct 2024 - Present    9-Month Professional Diploma, ITI",
            "                      Software Testing & Quality Assurance track, Smart Village, Egypt",
        ]
    lines += [
        f"Sep {grad - 4} - {grad}         {degree}",
        f"                      {uni}",
        "",
        "Professional Experience",
        f"{2024 - min(years, 3)} - Present        {title}",
        f"                      {employer}",
        "                      - Reviewed requirements and business processes; designed test cases and UAT packs.",
        "                      - Performed system, regression, and acceptance testing across web and API layers.",
        "                      - Logged and tracked defects; reported coverage and release readiness to leads.",
    ]
    if years >= 3:
        start = 2024 - years
        end = 2024 - min(years, 3)
        lines += [
            f"{start} - {end}              Software Tester / QA Engineer",
            f"                      {prev}",
            "                      - Executed manual and automated tests; maintained regression suites.",
            "                      - Collaborated with developers on defect root-cause and retest cycles.",
        ]
    lines += ["", "Certificates"]
    for cert in certs:
        lines.append(f"- {cert}")
    lines += ["", "Projects"]
    for project in projects:
        lines.append(f"- {project}")
    lines += ["", "Technical Skills"]
    for skill in skills:
        lines.append(f"- {skill}")
    lines += [
        "",
        "Soft Skills",
        f"- {rng.choice(SOFT)}",
        "",
        "Languages",
        "- Arabic - Native",
        "- English - Professional working proficiency",
    ]
    wrapped: list[str] = []
    for line in lines:
        wrapped.extend(wrap(line) if len(line) > 98 else [line])
    return name, wrapped


def write_pdf(path: Path, lines: list[str]) -> None:
    pages: list[list[str]] = []
    page: list[str] = []
    for line in lines:
        page.append(line)
        if len(page) >= 46:
            pages.append(page)
            page = []
    if page:
        pages.append(page)

    objects = ["", ""]  # 1-based later
    # We'll build objects list 1-indexed by appending

    font_obj = 3 + len(pages) * 2
    # Structure:
    # 1 catalog, 2 pages, then for each page: page obj, content obj, then font
    kids = []
    content_objs = []
    page_objs = []

    objs: dict[int, str] = {}
    next_id = 3
    page_ids: list[int] = []
    content_ids: list[int] = []

    for _ in pages:
        page_ids.append(next_id)
        next_id += 1
        content_ids.append(next_id)
        next_id += 1
    font_id = next_id

    kids_str = " ".join(f"{pid} 0 R" for pid in page_ids)
    objs[1] = "<< /Type /Catalog /Pages 2 0 R >>"
    objs[2] = f"<< /Type /Pages /Kids [{kids_str}] /Count {len(pages)} >>"

    for page_id, content_id, page_lines in zip(page_ids, content_ids, pages):
        stream_lines = ["BT", "/F1 10 Tf", "50 770 Td"]
        for i, line in enumerate(page_lines):
            text = pdf_escape(line if line else " ")
            size = 14 if i == 0 else 10
            if i == 0:
                stream_lines = ["BT", "/F1 16 Tf", "50 770 Td", f"({text}) Tj"]
            else:
                leading = 18 if i == 1 else 14
                stream_lines.append(f"0 -{leading} Td")
                if i == 1:
                    stream_lines.append("/F1 11 Tf")
                elif i == 2:
                    stream_lines.append("/F1 9 Tf")
                stream_lines.append(f"({text}) Tj")
        stream_lines.append("ET")
        stream = "\n".join(stream_lines)
        objs[content_id] = f"<< /Length {len(stream.encode('latin-1', 'replace'))} >>\nstream\n{stream}\nendstream"
        objs[page_id] = (
            f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
            f"/Contents {content_id} 0 R /Resources << /Font << /F1 {font_id} 0 R >> >> >>"
        )

    objs[font_id] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"
    max_id = font_id

    parts = ["%PDF-1.4"]
    offsets = [0]
    for i in range(1, max_id + 1):
        offsets.append(sum(len(p.encode("latin-1", "replace")) + 1 for p in parts))
        body = objs[i]
        parts.append(f"{i} 0 obj\n{body}\nendobj")

    xref_pos = sum(len(p.encode("latin-1", "replace")) + 1 for p in parts)
    xref = [f"xref", f"0 {max_id + 1}", "0000000000 65535 f "]
    running = 0
    encoded_parts = []
    acc = "%PDF-1.4\n"
    offsets = [0]
    out_chunks = ["%PDF-1.4\n"]
    pos = len(out_chunks[0])
    for i in range(1, max_id + 1):
        offsets.append(pos)
        chunk = f"{i} 0 obj\n{objs[i]}\nendobj\n"
        out_chunks.append(chunk)
        pos += len(chunk.encode("latin-1", "replace"))

    xref_start = pos
    xref_lines = ["xref\n", f"0 {max_id + 1}\n", "0000000000 65535 f \n"]
    for i in range(1, max_id + 1):
        xref_lines.append(f"{offsets[i]:010d} 00000 n \n")
    trailer = (
        f"trailer\n<< /Size {max_id + 1} /Root 1 0 R >>\nstartxref\n{xref_start}\n%%EOF\n"
    )
    data = "".join(out_chunks) + "".join(xref_lines) + trailer
    path.write_bytes(data.encode("latin-1", "replace"))


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    rng = random.Random(2026)
    used_names: set[str] = set()
    for idx in range(1, COUNT + 1):
        name, lines = build_cv_lines(rng, idx)
        slug = name.replace(" ", "_").replace(".", "")
        if slug in used_names:
            slug = f"{slug}_{idx}"
        used_names.add(slug)
        path = OUT_DIR / f"{idx:04d}_{slug}_CV.pdf"
        write_pdf(path, lines)
        if idx % 250 == 0:
            print(f"generated {idx}/{COUNT}")
    print(f"done: {COUNT} CVs in {OUT_DIR}")


if __name__ == "__main__":
    main()
