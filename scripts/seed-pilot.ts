import { ensurePilotCatalogAndRoster } from "@/db/seed/pilot-roster";

async function main() {
  console.log("Seeding IUB CSE skills/courses catalog and Pilot faculty/staff roster...");
  const start = Date.now();
  await ensurePilotCatalogAndRoster();
  console.log(`Pilot catalog & roster seed completed in ${Date.now() - start} ms.`);
  process.exit(0);
}

main().catch((err) => {
  console.error("Failed to seed Pilot catalog & roster:", err);
  process.exit(1);
});
