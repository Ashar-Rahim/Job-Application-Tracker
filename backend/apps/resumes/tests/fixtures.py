"""Sample resume payloads shared by tests (and handy for manual QA)."""

STRONG_RESUME = {
    "title": "Backend — fintech",
    "template_key": "ATS_CLEAN",
    "target_role": "Senior Backend Engineer",
    "full_name": "Jordan Rivera",
    "headline": "Senior Backend Engineer · Payments & Distributed Systems",
    "email": "jordan.rivera@example.com",
    "phone": "+1 415 555 0134",
    "location": "San Francisco, CA",
    "links": [{"label": "GitHub", "url": "https://github.com/example"}, {"label": "LinkedIn", "url": "https://linkedin.com/in/example"}],
    "summary": (
        "Backend engineer with 7 years building high-throughput payment and ledger systems in Python and Go. "
        "Led the migration of a monolith to event-driven microservices processing $2B in annual volume, and "
        "mentored a team of five engineers. Focused on reliability, observability and clean API design."
    ),
    "skills": ["Python", "Django", "PostgreSQL", "Redis", "Kafka", "Docker", "Kubernetes", "AWS",
               "REST", "GraphQL", "Microservices", "CI/CD", "Testing", "Terraform"],
    "experience": [
        {
            "title": "Senior Backend Engineer", "company": "Ledgerly", "location": "San Francisco, CA",
            "start_date": "2022-03", "current": True,
            "bullets": [
                "Led migration of the payments monolith to 14 Kafka-backed microservices, cutting deploy time from 2 hours to 9 minutes",
                "Reduced p95 API latency by 43% by redesigning PostgreSQL indexes and adding a Redis read-through cache",
                "Built an idempotent ledger service handling 1.2M transactions per day with zero reconciliation errors",
                "Mentored 5 engineers and introduced design reviews that cut production incidents by 30%",
            ],
        },
        {
            "title": "Backend Engineer", "company": "ShopFast", "location": "Austin, TX",
            "start_date": "2019-01", "end_date": "2022-02",
            "bullets": [
                "Shipped a REST and GraphQL order API serving 40k requests per minute at peak on AWS",
                "Automated CI/CD with Docker and GitHub Actions, raising release frequency from weekly to 15 times a day",
                "Designed a fraud-scoring pipeline that saved $350k annually in chargebacks",
            ],
        },
    ],
    "education": [
        {"institution": "University of Texas at Austin", "degree": "B.S.", "field": "Computer Science",
         "start_date": "2014-08", "end_date": "2018-05", "grade": "GPA 3.8"},
    ],
    "projects": [
        {"name": "pg-shard-kit", "url": "https://github.com/example/pg-shard-kit",
         "description": "Open-source toolkit for online PostgreSQL resharding.",
         "bullets": ["Grew to 1.4k GitHub stars and 30 contributors in the first year"],
         "technologies": ["Python", "PostgreSQL", "asyncio"]},
    ],
    "certifications": [
        {"name": "AWS Certified Solutions Architect – Associate", "issuer": "Amazon Web Services", "date": "2023-06"},
    ],
}

WEAK_RESUME = {
    "title": "My resume",
    "target_role": "Backend Engineer",
    "full_name": "Sam Lee",
    "summary": "I am a hard worker.",
    "skills": ["Teamwork", "Microsoft Office"],
    "experience": [
        {
            "title": "Developer", "company": "Some Co",
            "bullets": [
                "Responsible for fixing bugs",
                "Worked on the website",
                "I helped with  meetings",
                "Did tasks",
                "Answered emails",
                "Wrote code",
                "Attended standups",
            ],
        }
    ],
}
