import { PrismaClient } from "@prisma/client";

/**
 * Seeds a demo user so you can exercise owner-scoped endpoints locally without
 * completing the Google OAuth flow. Run: pnpm --filter @dukkanify/api prisma:seed
 */
const prisma = new PrismaClient();

async function main() {
  const user = await prisma.user.upsert({
    where: { googleId: "demo-google-id" },
    update: {},
    create: {
      googleId: "demo-google-id",
      email: "abdullah@dukkanify.ae",
      name: "Abdullah",
    },
  });
  console.log(`Seeded demo user: ${user.email} (${user.id})`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => void prisma.$disconnect());
