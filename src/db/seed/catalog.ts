import { sql } from "drizzle-orm";
import { getDb, type AppDatabase } from "@/db";
import { coursesCatalog, skillsCatalog } from "@/db/schema";
import {
  IUB_CSE_CORE_CREDITS_COURSES,
  IUB_CSE_COURSES_CATALOG,
  IUB_CSE_SKILLS_CATALOG,
} from "@/lib/data/seed-fixtures";
import type { CourseCatalogItem, SkillCatalogItem } from "@/lib/types/domain";

const EXTENDED_SKILLS: SkillCatalogItem[] = [
  { id: "skill-keras", slug: "keras", label: "Keras", category: "AI/ML", aliases: ["tf.keras"], isCurated: true },
  { id: "skill-transformers", slug: "huggingface-transformers", label: "HuggingFace Transformers", category: "AI/ML", aliases: ["BERT", "GPT", "LoRA", "fine-tuning"], isCurated: true },
  { id: "skill-langchain", slug: "llm-orchestration", label: "LLM Agent Orchestration", category: "AI/ML", aliases: ["RAG", "LangChain", "AI SDK", "prompt engineering"], isCurated: true },
  { id: "skill-rl", slug: "reinforcement-learning", label: "Reinforcement Learning", category: "AI/ML", aliases: ["RL", "PPO", "Q-learning", "Gymnasium"], isCurated: true },
  { id: "skill-speech", slug: "speech-processing", label: "Speech & Audio ML", category: "AI/ML", aliases: ["ASR", "Whisper", "Bangla speech", "librosa"], isCurated: true },
  { id: "skill-xai", slug: "explainable-ai", label: "Explainable AI (XAI)", category: "AI/ML", aliases: ["SHAP", "Grad-CAM", "LIME", "interpretability"], isCurated: true },
  { id: "skill-mlops", slug: "mlops", label: "MLOps & Model Evaluation", category: "AI/ML", aliases: ["Weights & Biases", "MLflow", "ONNX"], isCurated: true },
  { id: "skill-gnn", slug: "graph-neural-networks", label: "Graph Neural Networks", category: "AI/ML", aliases: ["GNN", "PyG", "graph learning"], isCurated: true },
  { id: "skill-federated", slug: "federated-learning", label: "Federated Learning", category: "AI/ML", aliases: ["privacy-preserving ML", "Flower"], isCurated: true },
  { id: "skill-ocr", slug: "document-ocr", label: "Document OCR & Layout Analysis", category: "AI/ML", aliases: ["OCR", "Tesseract", "Bangla OCR"], isCurated: true },

  { id: "skill-docker", slug: "docker", label: "Docker & Containers", category: "Systems", aliases: ["containers", "Dockerfile", "Compose"], isCurated: true },
  { id: "skill-kubernetes", slug: "kubernetes", label: "Kubernetes", category: "Systems", aliases: ["k8s", "helm", "orchestration"], isCurated: true },
  { id: "skill-rust", slug: "rust", label: "Rust Systems Programming", category: "Systems", aliases: ["cargo", "systems"], isCurated: true },
  { id: "skill-go", slug: "golang", label: "Go (Golang)", category: "Systems", aliases: ["Go", "microservices"], isCurated: true },
  { id: "skill-networking", slug: "computer-networks", label: "Computer Networks & SDN", category: "Systems", aliases: ["TCP/IP", "Mininet", "ns-3", "SDN"], isCurated: true },
  { id: "skill-distributed", slug: "distributed-systems", label: "Distributed Systems", category: "Systems", aliases: ["consensus", "Raft", "gRPC", "Kafka"], isCurated: true },
  { id: "skill-cloud", slug: "cloud-computing", label: "Cloud Architecture (AWS/GCP)", category: "Systems", aliases: ["AWS", "GCP", "serverless"], isCurated: true },
  { id: "skill-cryptography", slug: "applied-cryptography", label: "Applied Cryptography", category: "Systems", aliases: ["TLS", "PKI", "zero-knowledge"], isCurated: true },
  { id: "skill-os", slug: "operating-systems", label: "OS & Kernel Instrumentation", category: "Systems", aliases: ["eBPF", "Linux kernel", "concurrency"], isCurated: true },

  { id: "skill-accessibility", slug: "web-accessibility", label: "Web & Assistive Accessibility", category: "HCI", aliases: ["a11y", "WCAG", "screen readers", "ARIA"], isCurated: true },
  { id: "skill-qualitative", slug: "qualitative-coding", label: "Qualitative Interviews & Thematic Coding", category: "HCI", aliases: ["interviews", "ethnography", "NVivo"], isCurated: true },
  { id: "skill-survey-design", slug: "survey-design", label: "Quantitative User Surveys", category: "HCI", aliases: ["SUS", "NASA-TLX", "Likert", "SPSS"], isCurated: true },
  { id: "skill-visualization", slug: "data-visualization", label: "Interactive Data Visualization", category: "HCI", aliases: ["D3", "Vega-Lite", "Recharts", "Chart.js"], isCurated: true },
  { id: "skill-design-systems", slug: "design-systems", label: "Design Systems & Tokens", category: "HCI", aliases: ["tokens", "component library", "HeroUI"], isCurated: true },
  { id: "skill-ar-vr", slug: "xr-prototyping", label: "AR / VR Interaction", category: "HCI", aliases: ["Unity", "WebXR", "spatial UI"], isCurated: true },

  { id: "skill-tailwind", slug: "tailwind-css", label: "Tailwind CSS", category: "Web/Mobile", aliases: ["Tailwind", "CSS", "responsive UI"], isCurated: true },
  { id: "skill-fastapi", slug: "fastapi", label: "FastAPI & Python APIs", category: "Web/Mobile", aliases: ["FastAPI", "Pydantic", "uvicorn"], isCurated: true },
  { id: "skill-django", slug: "django", label: "Django & DRF", category: "Web/Mobile", aliases: ["Django", "DRF"], isCurated: true },
  { id: "skill-graphql", slug: "graphql", label: "GraphQL APIs", category: "Web/Mobile", aliases: ["Apollo", "GraphQL"], isCurated: true },
  { id: "skill-supabase", slug: "supabase", label: "Supabase & Drizzle ORM", category: "Web/Mobile", aliases: ["Supabase", "Drizzle", "Prisma"], isCurated: true },
  { id: "skill-android", slug: "android-kotlin", label: "Android (Kotlin)", category: "Web/Mobile", aliases: ["Kotlin", "Jetpack Compose", "Android"], isCurated: true },
  { id: "skill-react-native", slug: "react-native", label: "React Native", category: "Web/Mobile", aliases: ["Expo", "cross-platform mobile"], isCurated: true },
  { id: "skill-java", slug: "java-spring", label: "Java & Spring Boot", category: "Web/Mobile", aliases: ["Java", "Spring"], isCurated: true },

  { id: "skill-pcb", slug: "pcb-design", label: "PCB Design & KiCad", category: "IoT/Hardware", aliases: ["KiCad", "schematic", "hardware"], isCurated: true },
  { id: "skill-fpga", slug: "fpga-verilog", label: "FPGA & Verilog", category: "IoT/Hardware", aliases: ["Verilog", "VHDL", "FPGA"], isCurated: true },
  { id: "skill-mqtt", slug: "mqtt-lorawan", label: "MQTT & LoRaWAN Telemetry", category: "IoT/Hardware", aliases: ["LoRa", "LoRaWAN", "BLE", "Zigbee"], isCurated: true },
  { id: "skill-edge-ai", slug: "tinyml-edge-ai", label: "TinyML & Edge Inference", category: "IoT/Hardware", aliases: ["TinyML", "TensorFlow Lite", "Raspberry Pi", "Jetson"], isCurated: true },
  { id: "skill-signal", slug: "dsp-signals", label: "Signal Processing", category: "IoT/Hardware", aliases: ["DSP", "EEG", "ECG", "FFT"], isCurated: true },

  { id: "skill-formal", slug: "formal-verification", label: "Formal Methods & Model Checking", category: "Theory", aliases: ["TLA+", "Z3", "SMT", "verification"], isCurated: true },
  { id: "skill-quantum", slug: "quantum-computing", label: "Quantum Algorithms (Qiskit)", category: "Theory", aliases: ["Qiskit", "quantum circuits"], isCurated: true },
  { id: "skill-compilers", slug: "compilers-static-analysis", label: "Compilers & Static Analysis", category: "Theory", aliases: ["LLVM", "AST", "program analysis"], isCurated: true },
  { id: "skill-optimization", slug: "combinatorial-optimization", label: "Mathematical Optimization", category: "Theory", aliases: ["LP", "MILP", "operations research"], isCurated: true },
  { id: "skill-bioinformatics", slug: "bioinformatics", label: "Computational Bioinformatics", category: "Theory", aliases: ["genomics", "sequence alignment", "Biopython"], isCurated: true },

  { id: "skill-playwright", slug: "automated-testing", label: "Automated Testing (Vitest / Playwright)", category: "Tools", aliases: ["Playwright", "Vitest", "pytest", "QA"], isCurated: true },
  { id: "skill-cicd", slug: "github-actions-cicd", label: "CI/CD Pipelines", category: "Tools", aliases: ["GitHub Actions", "CI", "automation"], isCurated: true },
  { id: "skill-zotero", slug: "literature-management", label: "Systematic Literature Review", category: "Tools", aliases: ["Zotero", "PRISMA", "BibTeX", "IEEE Xplore"], isCurated: true },
  { id: "skill-jupyter", slug: "jupyter-notebooks", label: "Jupyter & Reproducible Notebooks", category: "Tools", aliases: ["Jupyter", "Colab", "Kaggle"], isCurated: true },
  { id: "skill-cad", slug: "3d-cad", label: "3D CAD & Enclosures", category: "Tools", aliases: ["Fusion 360", "SolidWorks", "3D printing"], isCurated: true },
];

const EXTENDED_COURSES: CourseCatalogItem[] = [
  { code: "CSE 101", title: "Introduction to Computer Science" },
  { code: "CSE 104", title: "Electrical Circuits" },
  { code: "CSE 201", title: "Discrete Mathematics" },
  { code: "CSE 210", title: "Digital Logic Design" },
  { code: "CSE 214", title: "Computer Organization and Architecture" },
  { code: "CSE 216", title: "Data Communication" },
  { code: "CSE 305", title: "Software Engineering" },
  { code: "CSE 310", title: "Operating Systems" },
  { code: "CSE 315", title: "Design of Operating Systems" },
  { code: "CSE 316", title: "Theory of Computation" },
  { code: "CSE 411", title: "Compiler Construction" },
  { code: "CSE 421", title: "Computer Graphics" },
  { code: "CSE 431", title: "Natural Language Processing" },
  { code: "CSE 435", title: "Computer Vision and Image Processing" },
  { code: "CSE 447", title: "Information Security and Cryptography" },
  { code: "CSE 460", title: "Internet of Things" },
];

export const CANONICAL_SKILLS_SEED: SkillCatalogItem[] = [
  ...IUB_CSE_SKILLS_CATALOG,
  ...EXTENDED_SKILLS,
];

const mergedCoursesMap = new Map<string, CourseCatalogItem>();
for (const course of [
  ...IUB_CSE_CORE_CREDITS_COURSES,
  ...IUB_CSE_COURSES_CATALOG,
  ...EXTENDED_COURSES,
]) {
  if (!mergedCoursesMap.has(course.code)) {
    mergedCoursesMap.set(course.code, course);
  }
}

export const CANONICAL_COURSES_SEED: CourseCatalogItem[] = Array.from(
  mergedCoursesMap.values()
).sort((a, b) => a.code.localeCompare(b.code));

let catalogSeeded = false;

export async function seedCatalog(
  db: AppDatabase = getDb(),
  options?: { force?: boolean }
): Promise<{
  skillsCount: number;
  coursesCount: number;
}> {
  if (!options?.force && catalogSeeded) {
    return {
      skillsCount: CANONICAL_SKILLS_SEED.length,
      coursesCount: CANONICAL_COURSES_SEED.length,
    };
  }

  if (!options?.force) {
    const existing = await db
      .select({ id: skillsCatalog.id })
      .from(skillsCatalog)
      .limit(1);
    if (existing[0]) {
      catalogSeeded = true;
      return {
        skillsCount: CANONICAL_SKILLS_SEED.length,
        coursesCount: CANONICAL_COURSES_SEED.length,
      };
    }
  }

  await db
    .insert(skillsCatalog)
    .values(
      CANONICAL_SKILLS_SEED.map((skill) => ({
        id: skill.id,
        slug: skill.slug,
        label: skill.label,
        category: skill.category,
        aliases: skill.aliases,
        isCurated: skill.isCurated,
      }))
    )
    .onConflictDoUpdate({
      target: skillsCatalog.id,
      set: {
        slug: sql`excluded.slug`,
        label: sql`excluded.label`,
        category: sql`excluded.category`,
        aliases: sql`excluded.aliases`,
        isCurated: sql`excluded.is_curated`,
      },
    });

  await db
    .insert(coursesCatalog)
    .values(
      CANONICAL_COURSES_SEED.map((course) => ({
        code: course.code,
        title: course.title,
      }))
    )
    .onConflictDoUpdate({
      target: coursesCatalog.code,
      set: {
        title: sql`excluded.title`,
      },
    });

  catalogSeeded = true;
  return {
    skillsCount: CANONICAL_SKILLS_SEED.length,
    coursesCount: CANONICAL_COURSES_SEED.length,
  };
}
