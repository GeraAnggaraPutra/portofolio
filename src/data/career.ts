export const careerCompanies = [
  {
    id: "nusapala", name: "PT Nusapala Berkah Autonomous", role: "Backend Developer",
    period: "Jul 2025 – Present", city: "Jakarta", color: "#f59e0b", glowRgb: "245,158,11",
    summary: "I build Go services for web and mobile teams. I turn functional specifications into API contracts, database transactions and unit tests for the business rules behind each endpoint.",
    details: [
      ["UNARA People", "I independently engineered the backend for the SaaS administration tools, web HR workspace and employee app. The gateway validates access, Master holds company rules, Transaction processes attendance, requests, approvals and payroll, and Report serves results and payslips. For attendance sync and payroll, I use transactions and retry-safe processing to keep a repeated request from applying the same change twice."],
      ["MyNusapala", "I refactored parking membership APIs from Laravel to Go, restructuring queries and request handling to improve response times. I integrated Xendit and Midtrans for membership payments and GoPay linking, and routed requests to the appropriate parking location while keeping local records in sync."],
      ["Engineering practice", "I document REST APIs in Swagger and maintain reusable Go templates with routing, middleware, unit tests and Docker Compose environments. I review code and mentor colleagues on Go implementation. When an operation fails, I trace requests through logs, metrics and database queries."],
    ],
    stack: ["Go", "PostgreSQL", "Redis", "Swagger", "Docker", "Prometheus", "Grafana", "Loki"],
  },
  {
    id: "plabs", name: "PLABS.ID", role: "Software Engineer",
    period: "May 2023 – May 2025", city: "Bandung", color: "#38bdf8", glowRgb: "56,189,248",
    summary: "At PT Padjadjaran Teknologi Informasi, I progressed from intern to Software Engineer. My client work included Tawada’s internal travel and budget requests, with divisional approvals and Epicor synchronization, and a warehouse system that tracked shipments and supported RFID stock counts.",
    details: [
      ["Software Engineer · Feb 2024 – May 2025", "I designed schemas and tuned queries across PostgreSQL, MySQL, Microsoft SQL Server and Oracle. I wrote scheduled jobs in Go, used goroutines for concurrent work and Redis to cache repeated reads. I also built Next.js API routes for a conference tool, documented APIs in Postman and integrated Firebase Cloud Messaging and Google Cloud Storage."],
      ["Working across teams", "I clarified requirements with project managers, agreed on API payloads with frontend engineers, and worked through deployment and usability questions with DevOps and designers. We tracked delivery in Lark."],
      ["Junior Software Engineer · Sep 2023 – Feb 2024", "I designed PostgreSQL tables and built Go REST APIs, tracked sprint work in Jira, reviewed code and maintained technical documentation. I mentored vocational students through their first backend project. Within three months they could build CRUD APIs with JWT authentication."],
      ["Software Engineer Intern · May 2023 – Sep 2023", "I learned Go through hands-on API and database work, debugging requests and refining queries. I also maintained Laravel backends, which gave me experience reading and changing an existing application alongside writing new Go code."],
    ],
    stack: ["Go", "PostgreSQL", "MySQL", "SQL Server", "Oracle", "Redis", "Next.js", "Postman"],
  },
];
