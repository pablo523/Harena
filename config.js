/* ===================== HARENA – inställningar =====================
   Supabase-projektets adress och den publika anon-nyckeln.
   Anon-nyckeln är gjord för att synas publikt; databasens säkerhetsregler
   (supabase/migrations/) bestämmer vad varje spelare får läsa och ändra. */
window.HARENA_CONFIG={
  url:'https://tleibqmqmrjvgapdtzfj.supabase.co',
  key:'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRsZWlicW1xbXJqdmdhcGR0emZqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5ODE1MDUsImV4cCI6MjExMjU1NzUwNX0.jfqGoVHySqsLlrn5OV2BLuLUeGK6ZNAor0srLTea78c',
  // Online räknas alla strider och handlingar på servern (Edge Function "fight").
  serverstrid:true,
  // Klanens silver och förråd i databasen (migrering 010).
  serverklan:true,
  // Klanbyggnader och gruvan i databasen (migrering 011).
  serverklanbygg:true,
  serverhandling:true
};
