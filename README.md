# NEXUS TNA

AI-powered bank-wide CV Training Needs & Development Analysis Platform.

The platform ingests employee CVs (designed for 3,000+), extracts skills against a banking competency framework, and produces:

- Individual Training Needs Analysis (TNA)
- Role-based Skills Gap Analysis
- 12 / 24 / 36-month Career Development Plans
- A bank-wide training strategy, academy design, budget, and quarterly roadmap

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

On first load the app seeds:

- The five CVs in `/CV`
- A modelled commercial-bank workforce (400 profiles) so executive views are populated

Use **Bank Strategy → Scale to 3,000 profiles** to expand the modelled population. Use **CV Ingestion** to upload additional PDF / DOCX / TXT files in batches of up to 250.

## What is analysed

Each CV is scored against bank roles including QA / digital delivery, core banking, retail, credit, AML/KYC, treasury, cybersecurity, and data. Gaps become prioritised academy programmes with hours, modality, and indicative cost.

## Notes

- Analysis is deterministic and explainable (taxonomy + role matrices). Optional LLM narrative can be added later behind an API key.
- Demo employees are labelled `demo`. Submitted and uploaded CVs are labelled `known-cv` / `upload`.
- Store persists to `data/store.json`.
