if (!process.env.ESTOCA_TEST_DATABASE_URL) {
  console.error(
    "Defina ESTOCA_TEST_DATABASE_URL com a URL de um PostgreSQL de teste.\n" +
      "Exemplo (PowerShell):\n" +
      "$env:ESTOCA_TEST_DATABASE_URL='postgres://postgres:postgres@localhost:55432/estoca_test'",
  );
  process.exit(1);
}
