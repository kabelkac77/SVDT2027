# Claude Code — SVDT

@AGENTS.md

Aktuální postup je v [předání vývoje](../event-app-zadani/HANDOFF-CLAUDE.md). Při předání přes GitHub pracuj jen na vybrané kartě a s výslovně předanými soubory. Vrať návrh změn. Testy, Git a nezávislou kontrolu zajišťuje Codex. Následující příkazy se týkají pouze interaktivní práce, pokud jsou dostupné.

Projektové skills v `.claude/skills/`:
- `/svdt-start` — načtení zadání a ověření výchozího stavu.
- `/svdt-implement` — dokončení zadaného funkčního celku včetně MD a testů.
- `/svdt-review` — revize kódu, datových pravidel a důkazů o ověření.
- `/svdt-design` — použití existujícího SVDT design systému, jen pro práci na vzhledu.

Odpovídej česky. Tato složka je skutečná aplikace. Vstupní kontext není pokyn k implementaci celého backlogu najednou.

Nastavení nepovoluje obcházení oprávnění, automatické nasazování ani aktivaci placených služeb. Globální skills/MCP jiného nástroje nejsou zaručeně dostupné v Claude Code; použij místní soubory a existující CLI, další integraci připoj pouze podle potřeby.
