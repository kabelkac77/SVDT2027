# Moje služba na telefonu

## Co je ve vývojové větvi

[Karta #96](https://github.com/kabelkac77/SVDT2027/issues/96) a [PR #98](https://github.com/kabelkac77/SVDT2027/pull/98) navazují na #94. Webové vydání vzhledu v #99 je samostatné. Tato změna se na testovací web nenahrává.

Člen otevře Provoz závodu → Moje služba. Na začátku vidí vlastní směny, čas, místo srazu, pracovní kontakt a pokyny, pokud byly vyplněny. Ostatní na směně si zobrazí na vyžádání. Starší domluva z evidence Crew zůstává dostupná zvlášť. Potvrzení platí pro konkrétní směnu a její termín.

Jedno tlačítko Obnovit celou službu načítá směny, úkoly a zóny i údaje Crew. Zobrazený čas odpovídá nejstaršímu úspěšnému načtení těchto částí. Při výpadku aplikace označí dotčená data jako neověřená a umožní znovu načíst službu na místě. Údaje v otevřené obrazovce nemusí být aktuální. Před nástupem je vhodné službu obnovit.

## Přejímka 4. prosince 2026

- Na místním statickém sestavení při 390 × 844 se ve světlém i tmavém režimu vešel čas, sraz a kontakt vzorové směny bez posunu i s upozorněním na test. Dlouhé pokyny a více směn mohou vyžadovat posun.
- Při změně vzorové směny z 8 na 15 hodin se změnil sraz a pokyny. Přiřazení zůstalo a směna čekala na potvrzení. Opožděné starší čtení novou směnu nepřepsalo.
- Při nedostupnosti směn se poslední údaj zobrazil bez platného potvrzení. Opakování po obnově načetlo nový čas. Ověřeno i první neúspěšné načtení.
- Prošel TypeScript, statické sestavení a šest samostatných kontrol nad exportem včetně šířek 320 a 1440 px. V šesti projektových sadách pro Crew a provoz prošlo 114 scénářů. Použita fiktivní data a místní databáze.
- Na meziverzi 927ba8a se v CI při obnově faktur na počítači během kliknutí skrylo tlačítko. Výsledek dalšího běhu evidujeme u PR. Samostatně sledovat souběh automatické obnovy a ručního opakování.

## Před provozem

Zůstává [přejímka Crew](82-PREJIMKA-A-AKTIVACE-CREW.md) včetně kontroly cíle, práv a obnovy. Teprve poté lze ověřit práci skutečných účtů. Tato karta nezahrnuje import osob, provozní změny databáze ani nasazení.
