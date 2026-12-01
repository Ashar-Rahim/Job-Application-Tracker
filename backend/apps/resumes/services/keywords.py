"""
Reference vocabularies for the resume scorer.

Kept as plain data so they can be tuned (or later moved to the DB) without
touching scoring logic.
"""

# Strong opening verbs for achievement bullets.
ACTION_VERBS = frozenset(
    """
    accelerated achieved architected automated boosted built championed coached consolidated created cut
    decreased delivered deployed designed developed directed drove eliminated enabled engineered established
    expanded generated grew headed implemented improved increased initiated integrated introduced launched
    led maintained managed mentored migrated modernized negotiated optimized orchestrated overhauled owned
    pioneered produced published rebuilt redesigned reduced refactored resolved revamped saved scaled secured
    shipped simplified spearheaded standardized streamlined strengthened tested trained transformed tripled
    doubled unified upgraded won wrote analyzed authored coordinated defined facilitated forecasted modeled
    oversaw partnered prototyped researched restructured
    """.split()
)

# Phrases that describe duties rather than outcomes.
WEAK_PHRASES = (
    "responsible for",
    "duties included",
    "worked on",
    "helped with",
    "helped to",
    "assisted with",
    "assisted in",
    "involved in",
    "participated in",
    "tasked with",
)

FIRST_PERSON = frozenset({"i", "me", "my", "mine", "myself"})

# Role family -> (match tokens for the target role, expected keywords).
# Keywords are lowercase; matching is whole-word and case-insensitive.
ROLE_KEYWORDS: dict[str, tuple[tuple[str, ...], tuple[str, ...]]] = {
    "backend": (
        ("backend", "back-end", "back end", "server", "api", "django", "python developer"),
        ("python", "java", "golang", "node.js", "sql", "postgresql", "mysql", "redis", "rest", "api", "graphql",
         "microservices", "docker", "kubernetes", "aws", "kafka", "django", "spring", "testing", "ci/cd"),
    ),
    "frontend": (
        ("frontend", "front-end", "front end", "ui engineer", "react", "web developer"),
        ("javascript", "typescript", "react", "vue", "angular", "html", "css", "next.js", "redux", "webpack",
         "vite", "accessibility", "jest", "responsive", "performance", "figma", "testing"),
    ),
    "fullstack": (
        ("fullstack", "full-stack", "full stack"),
        ("javascript", "typescript", "react", "node.js", "python", "sql", "postgresql", "rest", "api", "docker",
         "aws", "html", "css", "graphql", "testing", "ci/cd"),
    ),
    "mobile": (
        ("mobile", "ios", "android", "react native", "flutter"),
        ("swift", "kotlin", "ios", "android", "react native", "flutter", "dart", "swiftui", "jetpack compose",
         "rest", "firebase", "testing", "app store"),
    ),
    "devops": (
        ("devops", "sre", "site reliability", "platform", "infrastructure", "cloud engineer"),
        ("aws", "gcp", "azure", "kubernetes", "docker", "terraform", "ansible", "ci/cd", "linux", "prometheus",
         "grafana", "helm", "observability", "bash", "python", "networking"),
    ),
    "data_engineer": (
        ("data engineer", "analytics engineer", "etl"),
        ("python", "sql", "spark", "airflow", "dbt", "kafka", "snowflake", "bigquery", "etl", "data modeling",
         "aws", "redshift", "pipelines", "databricks"),
    ),
    "data_scientist": (
        ("data scientist", "data analyst", "analyst", "data science"),
        ("python", "sql", "pandas", "numpy", "statistics", "machine learning", "scikit-learn", "a/b testing",
         "tableau", "visualization", "experimentation", "regression"),
    ),
    "ml_engineer": (
        ("machine learning", "ml engineer", "ai engineer", "deep learning", "mlops"),
        ("python", "pytorch", "tensorflow", "machine learning", "deep learning", "nlp", "llm", "mlops",
         "kubernetes", "docker", "sql", "scikit-learn", "model deployment", "aws"),
    ),
    "product_manager": (
        ("product manager", "product owner", "pm"),
        ("roadmap", "stakeholders", "user research", "a/b testing", "metrics", "agile", "scrum", "jira", "sql",
         "prioritization", "go-to-market", "okrs", "analytics", "strategy"),
    ),
    "designer": (
        ("designer", "ux", "ui/ux", "product design"),
        ("figma", "user research", "prototyping", "wireframes", "design systems", "usability testing",
         "accessibility", "interaction design", "sketch", "adobe"),
    ),
}

# Section headings an ATS expects to find.
CORE_SECTIONS = ("summary", "experience", "education", "skills")
