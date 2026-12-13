/* ===================== HARENA – inställningar =====================
   Supabase-projektets adress och den publika anon-nyckeln.
   Anon-nyckeln är gjord för att synas publikt; databasens säkerhetsregler
   (supabase/migrations/) bestämmer vad varje spelare får läsa och ändra. */
window.HARENA_CONFIG={
  url:'https://tleibqmqmrjvgapdtzfj.supabase.co',
  key:'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRsZWlicW1xbXJqdmdhcGR0emZqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5ODE1MDUsImV4cCI6MjExMjU1NzUwNX0.jfqGoVHySqsLlrn5OV2BLuLUeGK6ZNAor0srLTea78c',
  // Strider som räknas på servern (Edge Function "fight"). Slå på ett flöde i taget
  // när funktionen är driftsatt i Supabase. Av = striden räknas i webbläsaren som förut.
  serverstrid:{school:true,beast:true,slump:true,gen:true,real:true,adv:true,daily:true,team:true,cfight:true,cmon:true},
  // Handlingar i staden som räknas på servern (fas 4). Slå på när migrering 007 är körd
  // och funktionen fight är inlagd på nytt.
  // Klanens silver och förråd i databasen (migrering 010).
  serverklan:true,
  // Klanbyggnader och gruvan i databasen (migrering 011).
  serverklanbygg:true,
  serverhandling:{buy:true,buymat:true,sell:true,bank:true,kneg:true,haggis:true,heal:true,sickout:true,equip:true,unequip:true,usemix:true,enchant:true,dice:true,pet:true,train:true,build:true,job:true,quitjob:true,craft:true,work:true,abort:true,ctrain:true,advquit:true,alloc:true,decline:true,kejsar:true,bio:true}
};
