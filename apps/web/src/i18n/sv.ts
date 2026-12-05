import type { Messages } from "./en.js";

/**
 * Swedish UI copy. Claude's own menu names ("Customize", "Skills", "Upload a
 * skill") stay in English because that is what people see in Claude.
 */
export const sv: Messages = {
  common: {
    moreInfo: "Mer information",
  },
  language: {
    label: "Språk",
    switchTo: (name: string) => `Byt språk till ${name}`,
  },
  lifecycle: {
    draft: "utkast",
    published: "inskickad",
    approved: "godkänd",
    hidden: "dold",
    deprecated: "utfasad",
  },
  roles: {
    labels: {
      user: "Läsare",
      maintainer: "Redaktör",
      admin: "Admin",
    },
    descriptions: {
      user: "Bläddra bland och installera godkända skills.",
      maintainer: "Publicera utkast och godkänn skills för katalogen.",
      admin: "Hantera kollegor plus allt en redaktör kan göra.",
    },
  },
  login: {
    checking: "Kontrollerar din inloggning…",
    redirecting: "Skickar dig till Microsoft…",
    signIn: "Logga in med Microsoft",
  },
  rail: {
    workspace: "Arbetsyta",
    overview: "Översikt",
    catalog: "Katalog",
    mySkills: "Mina skills",
    publish: "Publicera",
    reports: "Rapporter",
    team: "Team",
    mcps: "MCPs",
    leaderboard: "Topplista",
    signOut: "Logga ut",
    apiKey: "API-nyckel",
    apiKeyPlaceholder: "Ange token...",
  },
  topbar: {
    activeWorkspace: "Aktiv arbetsyta",
    workspaceOption: (id: string) => `Arbetsyta: ${id}`,
    newWorkspace: "+ Ny arbetsyta...",
    workspaceOverview: "Översikt över arbetsytan",
  },
  overview: {
    startHere: "Börja här",
    browseSkills: "Bläddra bland skills",
    shareSkill: "Dela en skill",
    developerSummary:
      "Använder du Claude Code, Codex, Cursor eller ChatGPT? Koppla in dem också",
    connectAria: "Koppla din agent via MCP",
    connectKicker: "Koppla din agent",
    connectTitle: "Kopiera installationsprompt för agenten",
    connectBody:
      "Välj din agent nedan och klistra in den kopierade prompten. Den kopplar upp sig mot den hostade MCP-servern och loggar in dig med ditt jobbkonto första gången. Ingen token att kopiera.",
    registry: "Register:",
    copyTargetAria: (label: string) =>
      `Kopiera MCP-installationsprompt för ${label}`,
    copied: "Kopierad",
    copyPrompt: "Kopiera prompt",
    metricsAria: "Nyckeltal för registret",
    approvedSkills: "Godkända skills",
    installs: "Installationer",
    needUpdate: "Behöver uppdateras",
    noSkillsYet: "Inga skills än",
    publishFirst: "Publicera första skillen",
  },
  connectClaude: {
    kicker: "Enklast",
    title: "Koppla Claude till biblioteket",
    intro:
      "Gör det en gång. Sedan frågar du bara Claude: den hittar skills åt dig, använder dem direkt och hjälper dig installera de du vill behålla. Inget att ladda ner.",
    copy: "Kopiera adressen",
    copied: "Kopierad",
    step1Title: "Öppna Inställningar och sedan Anslutningar",
    step1Body:
      "I Claude (claude.ai eller appen), klicka på Lägg till anpassad anslutning (Add custom connector).",
    step2Title: "Klistra in adressen",
    step2Body: (appName: string) =>
      `Döp den till ${appName}, klistra in adressen ovan och klicka Add.`,
    step3Title: "Klicka Connect och logga in",
    step3Body: "Med ditt vanliga jobbkonto. Bara första gången.",
    tryIt:
      'Testa sedan att fråga Claude: "Vilka skills har vi för att skriva CV?"',
  },
  howItWorks: {
    title: "Så funkar det",
    findTitle: "Hitta en skill",
    browse: "Bläddra bland skills",
    findRest: "och klicka på en för att se vad den gör.",
    downloadTitle: "Ladda ner den",
    downloadBody: "Ett klick. Filen hamnar i mappen Hämtade filer.",
    addTitle: "Lägg till den i Claude",
    addBody: "Ladda upp den under Customize och sedan Skills. Klart.",
    newToClaude: "Ny på Claude? Använd det på",
    inBrowserOr: "i webbläsaren, eller",
    downloadApp: "ladda ner skrivbordsappen",
  },
  addToClaude: {
    title: "Lägg till skillen i Claude",
    downloadTitle: "Ladda ner skillen.",
    downloadBefore: "Det sparar",
    downloadAfter: "i mappen Hämtade filer. Du behöver inte öppna filen.",
    downloadButton: "Ladda ner för Claude",
    openTitle: "Öppna Claude.",
    openBefore: "Använd",
    openAfter: "i webbläsaren, eller Claudes skrivbordsapp.",
    customizeTitle: "Gå till Customize och sedan Skills.",
    uploadTitle: "Klicka på +, sedan Create skill och sedan Upload a skill.",
    uploadBody: "Välj filen du nyss laddade ner.",
    enableTitle: "Slå på skillen.",
    enableBody:
      "Använd reglaget bredvid den i listan med skills. Sedan ber du bara Claude om hjälp som vanligt. Claude använder skillen när den passar.",
    promptTitle: "Eller låt Claude lägga till den åt dig",
    showPrompt: "Visa prompten",
    promptHint:
      "Kopiera prompten och klistra in den i Claude, i skrivbordsappen eller Claude Code. Claude kontrollerar din behörighet, laddar ner skillen och sparar den så att den fungerar i alla dina konversationer. Din personliga åtkomstnyckel läggs till när du kopierar, så dela inte den kopierade texten.",
    copied: "Kopierad",
    copyPrompt: "Kopiera prompt till Claude",
    copyFailed:
      "Det gick inte att kopiera till urklipp. Markera prompten ovan och kopiera den själv, eller prova en annan webbläsare.",
  },
  catalog: {
    allStatuses: "Alla statusar",
    approved: "Godkända",
    draftsPending: "Utkast och väntande",
    all: "Alla",
    loading: "Laddar skills…",
    empty: "Det finns inga skills i katalogen än.",
    featured: "Utvald godkänd skill",
    openCatalog: "Öppna katalogen",
    emptyDrafts:
      "Inga utkast eller väntande skills i den här kategorin matchar sökningen.",
    emptyApproved:
      "Inga godkända skills i den här kategorin matchar sökningen.",
    emptyAll: "Inga skills i den här kategorin matchar sökningen.",
    mineEmptyDrafts:
      "Du har inte laddat upp några utkast eller väntande skills i den här kategorin än.",
    mineEmptyApproved:
      "Du har inte laddat upp några godkända skills i den här kategorin än.",
    mineEmptyAll: "Du har inte laddat upp några skills i den här kategorin än.",
  },
  stats: {
    by: (name: string) => `av ${name}`,
    versionValue: (version: string) => `Version ${version}`,
    updated: (date: string) => `Uppdaterad ${date}`,
  },
  detail: {
    aria: "Skilldetaljer",
    selected: "Vald skill",
    copyLinkTitle: "Kopiera en delbar länk till skillen",
    copied: "Kopierad",
    copyLink: "Kopiera länk",
    developerSummary:
      "Använder du Claude Code, Codex eller Cursor? Installera med en prompt i stället",
    developerHint:
      "Klistra in prompten i Claude Code, Codex, Cursor eller en annan kodagent för att installera skillen och kontrollera att den fungerar.",
    installTarget: "Installera till",
    copyPrompt: "Kopiera prompt",
    downloadZip: "Ladda ner ZIP",
    noApproved: "Det finns ingen godkänd version att installera.",
    usage: "Användning",
    technical: "Tekniska detaljer: filer och validering",
    contents: "Innehåll",
    showLessAria: "Visa färre filer",
    showMoreAria: "Visa fler filer",
    showLess: "Visa färre",
    showMore: (count: number) => `Visa ${count} filer till`,
    validation: "Validering",
    activeVersion: "Aktiv version",
    noVersion: "Ingen version vald",
    approvedInstall: "Godkänd för installation",
    lifecycle: "Granskning",
    lifecycleCopy:
      "Redaktörer och admins granskar utkast här. När en skill godkänns går den att installera från katalogen.",
    approve: "Godkänn",
    hide: "Dölj",
    deprecate: "Fasa ut",
    proposal: {
      title: "Föreslagen ändring",
      summary: (by: string, version: string, date: string) =>
        `${by} föreslog version ${version} den ${date}.`,
      current: (version: string) =>
        `Kollegorna får ${version} tills ändringen är godkänd.`,
      noCurrent: "Kollegorna ser den när ändringen är godkänd.",
      decide: "Läs ändringen och godkänn eller avvisa den.",
      waiting: (owner: string) => `Väntar på att ${owner} godkänner den.`,
      theOwner: "skillens ägare",
      someone: "En kollega",
      approve: "Godkänn",
      reject: "Avvisa",
      download: "Ladda ner förslaget",
    },
    activity: (days: number) =>
      `Antal nedladdningar och trendlinjer gäller de senaste ${days} dagarna.`,
  },
  validation: {
    none: "Inga valideringsresultat än.",
    valid:
      "Paketet ser bra ut. Frontmatter i SKILL.md och medföljande filer är giltiga.",
    warnings: "Paketet klarade valideringen, med varningar.",
    blocking: "Valideringen hittade fel som måste åtgärdas.",
    errors: "Fel",
    warningsTitle: "Varningar",
  },
  reports: {
    title: "Användningsrapport",
    packages: "Paket",
    current: "Aktuella",
    needsUpdate: "Behöver uppdateras",
    tableAria: "Rapporter per paket",
    installs: (count: number) => `${count} installationer`,
    stale: (count: number) => `${count} inaktuella`,
  },
  publish: {
    localAria: "Publicera lokalt utkast",
    localTitle: "Publicera en lokal mapp",
    workspace: "Arbetsyta",
    createWorkspace: "+ Skapa egen arbetsyta...",
    newWorkspaceId: "Id för ny arbetsyta",
    newWorkspacePlaceholder: "t.ex. engineering",
    slug: "Slug",
    version: "Version",
    categories: "Kategorier",
    noCategories: "Inga kategorier valda. Välj eller lägg till en nedan.",
    newCategoryPlaceholder: "Lägg till en egen kategori...",
    addCategory: "+ Lägg till",
    name: "Namn (valfritt)",
    namePlaceholder: "t.ex. Min bästa skill",
    description: "Beskrivning (valfri)",
    descriptionPlaceholder: "t.ex. En skill som gör X",
    filesStaged: (count: number) => `${count} filer redo`,
    folder: "Mapp:",
    chooseDifferent: "Välj en annan mapp",
    dropHere: "Dra och släpp en skill-mapp här",
    orBrowse: "eller klicka för att välja mapp",
    chooseFolder: "Välj mapp",
    validate: "Validera",
    upload: "Ladda upp skill",
    preflight: "Förhandsvalidering",
    gitAria: "Importera från Git",
    gitTitle: "Importera från Git",
    gitDescription:
      "Importera en version av ett skill-paket direkt från ett Git-repo.",
    repository: "Repo",
    ref: "Ref",
    subdir: "Undermapp",
    import: "Importera",
  },
  team: {
    aria: "Teamlista",
    title: "Team",
    onlyYou: "Bara du har loggat in hittills",
    youAnd: (count: number) =>
      `Du och ${count} ${count === 1 ? "kollega" : "kollegor"} till`,
    refresh: "Uppdatera",
    yourAccount: "Ditt konto",
    joined: "Gick med",
    submitted: (count: number) =>
      `${count} ${count === 1 ? "skill" : "skills"} inskickade`,
    roles: "Roller",
    members: "Teammedlemmar",
    loading: "Laddar kollegor…",
    none: "Inga kollegor har loggat in än.",
    user: "Användare",
    role: "Roll",
    skillsSubmitted: "Inskickade skills",
    joinedColumn: "Gick med",
    you: " (du)",
    removeTitle: (name: string) => `Ta bort ${name}`,
    remove: "Ta bort",
    branding: "Arbetsytans utseende",
    logoUrl: "Logotyp-URL",
    logoHint:
      "Stöder http(s), sökvägar från roten och base64-kodade data-URL:er för bilder.",
    saving: "Sparar...",
    saveLogo: "Spara logotyp",
    clear: "Rensa",
    logoUpdateFailed: "Det gick inte att uppdatera arbetsytans logotyp.",
  },
  popularity: {
    noColleagues: "Inga kollegor använder den än",
    usedBy: (count: number) =>
      `Används av ${count} ${count === 1 ? "kollega" : "kollegor"}`,
    foundUseful: (count: number) => `${count} tycker att den är användbar`,
    ownUseful: (count: number) => `${count} användbar`,
    yourSkill: "Din skill",
    useful: "Användbar",
    removeUpvote: "Ta bort din röst",
    upvoteHint: "Rösta om den här skillen hjälpte dig",
    sortAria: "Sortera skills",
    sortLabel: "Sortera",
    sortPopular: "Populära",
    sortNewest: "Nyaste",
    sortName: "A–Ö",
  },
  mcps: {
    title: "MCP-servrar",
    intro:
      "Kopplingar som ger Claude tillgång till fler av företagets verktyg och mer av dess kunskap. Välj hur du använder Claude och anslut med adressen eller kommandot. När Claude är kopplad till biblioteket kan den lista dem åt dig också.",
    connectWith: "Anslut med",
    clientApp: "Claude-appen",
    clientCode: "Claude Code",
    clientCodex: "Codex",
    appSteps:
      "I Claude (webb eller desktop): Settings > Connectors > Add custom connector. Klistra in adressen, klicka Connect och logga in.",
    codeSteps:
      "Kör det här i en terminal och skriv sedan /mcp i Claude Code för att logga in.",
    codexSteps: (slug: string) =>
      `Kör det här i en terminal. Ber servern dig logga in, kör codex mcp login ${slug}.`,
    copy: "Kopiera",
    copied: "Kopierat",
    access: "Vem kan använda den",
    addedBy: (name: string) => `Tillagd av ${name}`,
    help: "Hjälp",
    add: "Lägg till MCP-server",
    edit: "Ändra",
    remove: "Ta bort",
    confirmRemove: (name: string) => `Ta bort ${name} från listan?`,
    save: "Spara",
    cancel: "Avbryt",
    saving: "Sparar…",
    loading: "Laddar MCP-servrar…",
    empty:
      "Inga MCP-servrar är listade än. Lägg till de ni använder så att kollegor hittar dem.",
    loadFailed: (message: string) => `Kunde inte ladda MCP-servrar: ${message}`,
    fieldName: "Namn",
    fieldUrl: "Adress (URL)",
    fieldDescription: "Vad den gör",
    fieldAccess: "Vem kan använda den",
    fieldNotes: "Bra att veta vid anslutning",
    fieldDocs: "Hjälpsida (valfri)",
    placeholderName: "Företagets hjärna",
    placeholderUrl: "https://example.com/mcp",
    placeholderDescription: "Sök i och lägg till i företagets wiki.",
    placeholderAccess: "Alla på företaget",
    placeholderNotes: "Logga in med ditt jobbkonto.",
    saved: (name: string) => `${name} sparad`,
    removed: (name: string) => `${name} borttagen`,
  },
  leaderboard: {
    title: "Populäraste skills",
    intro:
      "De skills som kollegor använder och röstar på mest. Att ladda en skill i en chatt räknas som att installera den, och ny användning väger tyngst.",
    loading: "Laddar skills…",
    empty:
      "Ingen har använt eller röstat på en skill än. Hitta en användbar i katalogen så kan den hamna först här.",
    by: (author: string) => `av ${author}`,
    you: " (din)",
    colleagues: (count: number) =>
      count === 1 ? "kollega använder den" : "kollegor använder den",
    upvotes: (count: number) => (count === 1 ? "röst" : "röster"),
    downloads: (count: number) =>
      count === 1 ? "nedladdning" : "nedladdningar",
  },
  usage: {
    title: "Användning",
    explain:
      "Varje gång en agent laddar skillen för att använda den (via bibliotekets MCP eller en koppling som serverar bibliotekets skills) och varje nedladdning eller installation. Bara antal: ingen kan se vem som använt en skill.",
    recent: (uses: number, people: number, days: number) =>
      `Använd ${uses} ${uses === 1 ? "gång" : "gånger"} av ${people} ${people === 1 ? "person" : "personer"} de senaste ${days} dagarna`,
    noneRecent: (days: number) => `Inte använd de senaste ${days} dagarna`,
    allTime: (uses: number, people: number) =>
      `Totalt: ${uses} ${uses === 1 ? "användning" : "användningar"} av ${people} ${people === 1 ? "person" : "personer"}`,
    noneEver: "Ingen har använt den här skillen än.",
    routeMcp: "Laddad eller installerad via MCP",
    routeWeb: "Nedladdad eller installerad från sajten",
    routeService: (name: string) => `Laddad via ${name}`,
  },
  notices: {
    upvoteSaved: "Tack — din röst är sparad",
    upvoteRemoved: "Rösten är borttagen",
    upvoteFailed: "Röstningen misslyckades",
    ready: "Redo",
    installCopied:
      "Installationsprompten är kopierad. Klistra in den i din agent.",
    mcpCopied: (label: string) =>
      `Installationsprompten för ${label} är kopierad`,
    catalogSynced: "Katalogen är uppdaterad",
    catalogEmpty: "Katalogen är tom. Publicera en skill för att komma igång.",
    refreshFailed: (message?: string) =>
      message
        ? `Det gick inte att uppdatera katalogen: ${message}`
        : "Det gick inte att uppdatera katalogen",
    apiUnavailable: (message?: string, demo?: boolean) =>
      `API:t svarar inte${message ? `: ${message}` : ""}${demo ? "; visar lokal demodata" : ""}`,
    noVersion: "Ingen vald version att flytta.",
    versionMoved: (version: string, state: string) =>
      `Version ${version} har nu status ${state}`,
    lifecycleFailed: "Det gick inte att byta status",
    roleUpdated: (role: string) => `Rollen ändrad till ${role}`,
    roleFailed: "Det gick inte att ändra rollen",
    confirmRemove: (name: string) =>
      `Ta bort ${name} från registret? Det går inte att ångra.`,
    userRemoved: (name: string) => `${name} har tagits bort`,
    removeFailed: "Det gick inte att ta bort användaren",
    skillNotFound: (slug: string) =>
      `Skillen "${slug}" finns inte i den här arbetsytan.`,
    linkCopied: "Länken är kopierad. Dela den med ditt team.",
    logoUpdated: "Arbetsytans logotyp är uppdaterad",
    logoCleared: "Arbetsytans logotyp är borttagen",
    chooseBeforeValidate: "Välj en skill-mapp innan du validerar.",
    validationWarnings:
      "Valideringen gick igenom med varningar. Du kan ladda upp utkastet för granskning.",
    validationPassed: "Valideringen gick igenom. Redo att ladda upp.",
    validationBlocking:
      "Valideringen hittade fel. Rätta dem före godkännande; du kan ändå ladda upp utkastet för granskning.",
    validationFailed: "Valideringen misslyckades",
    chooseBeforeUpload:
      "Välj en skill-mapp eller ett JSON-paket innan du laddar upp.",
    uploadedValid: (version: string) =>
      `Uppladdad som utkast: version ${version}. Valideringen gick igenom. En redaktör behöver godkänna den på sidan Katalog innan den går att ladda ner och installera.`,
    uploadedInvalid: (version: string) =>
      `Uppladdad som utkast: version ${version}. Valideringen hittade fel; rätta frontmatter före godkännande. Redaktörer ser listan med fel i Katalog.`,
    uploadFailed: "Uppladdningen misslyckades",
    noFilesStaged: "Inga filer valda",
    missingSkillMd:
      "Valideringsfel: Mappen saknar en SKILL.md-fil. Det krävs för att publicera.",
    filesStaged: (count: number, slug: string) =>
      `${count} filer från skill-mappen "${slug}" är redo att laddas upp.`,
    filesDropped: (count: number, slug: string) =>
      `${count} filer från mappen "${slug}" är redo att laddas upp.`,
  },
};
