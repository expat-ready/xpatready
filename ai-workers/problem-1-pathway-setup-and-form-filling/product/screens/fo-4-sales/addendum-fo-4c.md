# FO-4c addendum to the fo-4-sales concept: the Corporate screens

**Status:** a short addendum to the fo-4-sales concept (r2, approved by Lead B after the fresh challenge, P-223 (4); concept on branch lead-b-front-office). It adds no rule. It places the parts that concept already names for Corporate: BR-12, the Individual / Corporate switch, the company match and contacts. Written before the build (P-352). Style: P-473 (calm work app, details in right panels, one filled button per panel). **API:** FO-2b on main (`corporate/routes.ts`); no server change. **Proof:** j_98 W1 to W3 (R1.98's corporate prospect clause) and `tests/check_fo4c_corporate_browser.ts`.

## The journey by screens (1440 px)
Lead page › **Engage** › choose **Corporate**, type the company › (a company on file? choose it, or **New company**) › **Engage as Corporate** › the prospect page opens: **Company and contacts** › **Add contact** (name, email or phone, role) › **Pipeline** › **Corporate** › the company's card › its page › **Convert to client** (FO-2, on main) › FO-8 makes the case client.

## S1 Engage as Corporate (lead page, the Engage right panel)
* The panel that exists today gets a choice at the top, **Engage as**: Individual (the default, as today) or Corporate. Each choice has one line under it: Individual "<name> is the prospect."; Corporate "For an employer: the employer is the prospect, <name> its contact."
* Corporate shows one field, **Company name** (required, at most 200 characters), with the hint "The employer's operating name. A company already on file is offered, never linked by itself." The filled button reads **Engage as Corporate**.
* Empty name: "Enter the company's name." at the field. Nothing is sent.
* A name on file (AG-2-79 rules 3, 7-9; the server answers 409 COMPANY_MATCH): a box in the panel says "A company with this name is already on file. Nothing is linked until you choose." Each company the person may see is listed with "Same name" and its open prospects' numbers, and a **Use this company** button. A company they may not see is the server's nameless line plus "Ask a manager.", with no button. The last line is always **New company**. While the box shows, the filled button is off (its tooltip says why). Editing the name or switching to Individual clears the box.
* Done: the toast "Prospect <number> started in Engaged." and the prospect page opens (as Individual Engage does). The body text says what happens: a Corporate pipeline prospect, the company as subject, the enquirer added as the company's contact (its primary contact when it has none), still a Lead; who owns it; nothing sent.

## S2 Company and contacts (prospect page, Corporate only)
* A section **Company and contacts** under the Prospect box, shown only on a CORPORATE prospect (an Individual prospect has no such panel). It reads `GET companies/:id/contacts` and shows `Company: <name>`, then one line per live contact: the name and its role as a pill. Role words: Primary contact, Signatory, HR, Billing, Other.
* **Add contact** (key agent/prospect:edit; hidden without it) opens a right panel with Given names, Family name (optional), Email, Phone, and **Role** (required, "Choose a role" first). Primary is greyed out while the company has one, with the hint "The company has a primary contact already." (AG-2-77 rule 6: Make primary is a role change, a later part).
* Refusals at the field, before sending: "Enter the given name.", "Add an email or a phone number.", "Choose a role.". The server's own refusals (ALREADY_LINKED, PRIMARY_TAKEN) show at the top of the panel in its words.
* A person who may already be on file (409 KNOWN_PERSON): "This person may already be on file. Nothing is saved until you choose." Each match the adder may open has **Use this person**; another match is the nameless line. **Add as new** is always offered. This is the same box as Add a lead.
* Done: the toast "<given name> added to <company> as <role>." and the list updates.
* "Move to…" on a Corporate prospect offers the Corporate pipeline's own stages.
* Not in this row: Change role, End a contact, Change type (FO-2b has the routes; their screens are later rows).

## S3 Pipeline switch
* A group **Pipeline** with two toggles, **Individual** (the default) and **Corporate**, next to Board / List. It is kept in the address (`?type=CORPORATE`), so a link or a reload keeps it.
* The board, the List, their Source filter and saved views (`fo.pipeline.corporate`, already registered) belong to the chosen pipeline. Switching keeps Board/List and the sources, and drops the stage filter (each pipeline has its own stages). Corporate cards show the company's name. The subtitle reads "Employers you are working, by stage."

## Tests (each a pass and a fail)
j_98 W1 to W3 on screen (9/9); C1 to C6 in `check_fo4c_corporate_browser.ts`: empty company name refused / made; company match offered / used; Corporate page shows contacts / **an Individual prospect shows no contacts panel**; contact with no role refused / a known person linked; Corporate board lists it / Individual board does not; axe clean with both panels open; no sideways scroll at 375 px.
