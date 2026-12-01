/**
 * The scorer's keyword lists are lowercase for matching; show them the way people write them.
 * Unknown keywords fall back to Title Case per word.
 */
const CANON = {
  sql: "SQL", mysql: "MySQL", postgresql: "PostgreSQL", golang: "Go", java: "Java", python: "Python",
  "node.js": "Node.js", "next.js": "Next.js", javascript: "JavaScript", typescript: "TypeScript", graphql: "GraphQL",
  rest: "REST", api: "APIs", aws: "AWS", gcp: "GCP", azure: "Azure", "ci/cd": "CI/CD", html: "HTML", css: "CSS",
  redis: "Redis", kafka: "Kafka", docker: "Docker", kubernetes: "Kubernetes", terraform: "Terraform", django: "Django",
  spring: "Spring", react: "React", vue: "Vue", angular: "Angular", redux: "Redux", ios: "iOS", android: "Android",
  swiftui: "SwiftUI", "react native": "React Native", dbt: "dbt", etl: "ETL", nlp: "NLP", llm: "LLMs", mlops: "MLOps",
  pytorch: "PyTorch", tensorflow: "TensorFlow", "scikit-learn": "scikit-learn", "a/b testing": "A/B testing", okrs: "OKRs",
  bigquery: "BigQuery", snowflake: "Snowflake", databricks: "Databricks", figma: "Figma", jira: "Jira",
};

export function canonicalSkill(keyword) {
  const k = keyword.trim();
  return CANON[k.toLowerCase()] ?? k.replace(/\b([a-z])/g, (m) => m.toUpperCase());
}
