// These static paths share an 80 × 56 frame. The Common tools follow the
// illustration style Claude Code designed for the original catalogue.
// Rendering needs no account, network access, user content or SVG parser.
//
// Each entry has a wash, a solid shape and pen strokes. Task lists also have
// their own first action and a short example of what to put in that task.
const widgetCharacter=(()=>{
  const drawings={
    "insights":["M6 7 H72 V49 H6 Z","M14 32 H23 V43 H14 Z M31 25 H40 V43 H31 Z M48 31 H57 V43 H48 Z","M14 25 L33 15 L49 22 L70 4 M60 4 H70 V14 M9 49 H74"],
    "focus":["M40 10 C52 10 61 20 61 32 C61 44 52 54 40 54 C28 54 19 44 19 32 C19 20 28 10 40 10 Z","M34 2 H46 V9 H34 Z M40 32 V17 Q51 18 55 29 Z","M40 32 L49 24 M40 13 V16 M40 51 V48 M22 32 H25 M58 32 H55 M60 12 L66 6 M62 5 L68 11 M6 22 H14 M4 30 H12 M8 38 H16"],
    "countdown":["M12 10 H68 V52 H12 Z","M12 10 H68 V21 H12 Z M50 36 H62 V46 H50 Z","M24 4 V14 M56 4 V14 M18 29 H28 M35 29 H45 M52 29 H62 M18 41 H28 M35 41 H45 M12 52 H68"],
    "goal":["M34 8 C46 8 56 18 56 30 C56 42 46 52 34 52 C22 52 12 42 12 30 C12 18 22 8 34 8 Z","M34 22 C38 22 42 26 42 30 C42 34 38 38 34 38 C30 38 26 34 26 30 C26 26 30 22 34 22 Z M60 38 L68 46 L60 54 L52 46 Z","M34 30 L68 6 M58 6 H68 V16 M34 15 V18 M34 42 V45 M19 30 H22 M46 30 H49"],
    "database":["M6 8 H74 V50 H6 Z","M6 8 H74 V20 H6 Z M11 25 H24 V31 H11 Z M11 38 H24 V44 H11 Z","M6 20 H74 M30 20 V50 M53 20 V50 M6 34 H74 M36 27 H46 M59 27 H68 M36 41 H46 M59 41 H68"],
    "notepad":["M9 8 H53 V52 H9 Z","M42 37 L65 7 Q67 4 70 6 L74 9 Q76 11 74 14 L51 44 Z","M18 4 V12 M30 4 V12 M42 4 V12 M17 21 H44 M17 30 H36 M17 39 H29 M42 37 L39 49 L51 44 M60 14 L69 21"],
    "sticky":["M7 14 L46 4 L56 41 L17 51 Z","M28 9 L72 15 L68 41 L53 52 L22 48 Z","M39 5 L59 8 L57 18 L37 15 Z M53 52 L55 39 L68 41"],
    "checklist":["M11 5 H69 V51 H11 Z","M17 14 L20 11 L24 15 L31 8 L34 11 L24 21 Z M17 28 L20 25 L24 29 L31 22 L34 25 L24 35 Z","M40 15 H60 M40 29 H55 M40 43 H61 M20 39 H28 V47 H20 Z"],
    "htmlbox":["M6 7 H74 V50 H6 Z","M6 7 H74 V17 H6 Z M41 22 H47 L39 45 H33 Z","M13 12 H14 M21 12 H22 M28 26 L17 33 L28 40 M52 26 L63 33 L52 40"],
    "calendar":["M16 9 H64 L57 50 H9 Z","M16 9 H64 L62 21 H14 Z M64 9 L73 50 H57 Z","M27 4 L25 14 M51 4 L49 14 M23 27 H33 L26 34 Q34 32 32 39 Q30 45 21 42 M39 31 L45 27 L42 43 M38 43 H47 M9 50 H73"],
    "pos":["M10 22 H70 L74 48 H6 Z","M44 6 H66 L68 20 H42 Z M6 47 H74 V53 H6 Z","M16 28 H24 M30 28 H38 M16 35 H24 M30 35 H38 M16 42 H38 M48 29 H64 V40 H48 Z M55 20 V22"],
    "sales":["M6 14 L62 8 L74 34 L18 40 Z","M48 36 C48 32 72 32 72 36 V48 C72 52 48 52 48 48 Z","M48 36 C48 40 72 40 72 36 M48 42 C48 46 72 46 72 42 M24 26 C24 18 38 18 38 24 C38 30 26 32 24 26 Z"],
    "stock":["M6 6 H74 V50 H6 Z","M12 10 H26 V22 H12 Z M14 32 H26 V44 H14 Z M30 36 H40 V44 H30 Z","M6 22 H74 M6 44 H74 M10 50 V53 M70 50 V53 M50 12 H62 V22"],
    "receipts":["M20 6 H60 V44 L55 49 L50 44 L45 49 L40 44 L35 49 L30 44 L25 49 L20 44 Z","M30 47 H50 L54 53 H26 Z","M40 3 V47 M28 16 H52 M28 24 H46 M28 32 H52"],
    "social":["M6 12 H56 V50 H6 Z","M44 6 H74 V28 H58 L50 36 V28 H44 Z","M14 8 V16 M28 8 V16 M6 22 H44 M18 22 V50 M30 22 V50 M6 36 H44"],
    "campaign":["M14 22 L58 6 V50 L14 34 Z","M6 20 H14 V36 H6 Z M22 34 H32 L36 50 H26 Z","M58 6 V50 M66 20 Q72 28 66 36 M70 14 Q78 28 70 42","Start a campaign","Set the message, the audience and the run dates."],
    "leads":["M16 10 H64 V38 H16 Z","M10 38 H70 L66 52 H14 Z","M30 38 C30 30 50 30 50 38 M24 18 H44 M24 26 H56 M40 10 V6"],
    "brand":["M8 46 L18 6 L30 8 L22 49 Z M30 48 L52 10 L62 16 L42 52 Z","M18 48 L34 7 L46 12 L32 51 Z","M20 44 C22 42 26 42 26 46 M24 14 L36 17 M52 20 L60 24"],
    "funnel":["M8 8 H72 L46 34 V50 H34 V34 Z","M22 22 H58 L46 34 H34 Z M36 50 H44 V53 H36 Z","M8 14 H72 M34 34 H46 M40 38 V46"],
    "research":["M6 12 L28 6 L52 12 L74 6 V44 L52 50 L28 44 L6 50 Z","M44 36 L62 52 L66 48 L48 32 Z","M28 6 V44 M52 12 V50 M30 28 C30 18 48 18 48 28 C48 38 30 38 30 28 Z","Note a market finding","Record the source and what it means for your business."],
    "orders":["M6 10 H48 V40 H6 Z","M48 18 H64 L74 30 V40 H48 Z","M14 44 C14 38 24 38 24 44 C24 50 14 50 14 44 M54 44 C54 38 64 38 64 44 C64 50 54 50 54 44 M54 22 H62 L68 30 H54 Z"],
    "batches":["M6 26 H74 C74 44 60 52 40 52 C20 52 6 44 6 26 Z","M10 26 C20 20 60 20 70 26 Z M28 50 H52 V53 H28 Z","M56 4 L46 22 M42 22 C38 12 54 10 50 22 M30 36 H50"],
    "supplies":["M20 12 H60 V44 H20 Z","M14 6 H66 V12 H14 Z M14 44 H66 V50 H14 Z","M20 20 L60 16 M20 28 L60 24 M20 36 L60 32 M60 40 L74 52"],
    "dues":["M6 14 H66 V50 H6 Z","M46 24 H76 V40 H46 Z","M10 14 L50 4 L56 14 M56 32 C56 30 60 30 60 32 C60 34 56 34 56 32"],
    "proofs":["M32 8 C32 4 48 4 48 8 V22 H32 Z","M16 22 H64 V36 H16 Z","M20 42 H60 V52 H20 Z M24 30 H56"],
    "scope":["M6 30 C6 8 46 8 46 30 C46 52 6 52 6 30 Z","M42 40 H76 V48 H42 Z","M22 30 C22 24 30 24 30 30 C30 36 22 36 22 30 M50 40 V44 M58 40 V46 M66 40 V44 M74 40 V46"],
    "balance":["M6 30 H34 C34 40 6 40 6 30 Z M46 22 H74 C74 32 46 32 46 22 Z","M38 10 H42 V46 H38 Z M28 46 H52 L56 52 H24 Z","M14 14 L66 8 M14 14 L6 30 M14 14 L34 30 M66 8 L46 22 M66 8 L74 22"],
    "hours":["M18 6 H62 L44 28 L62 50 H18 L36 28 Z","M28 18 H52 L40 28 Z M24 50 L40 42 L56 50 Z","M12 4 H68 M12 52 H68 M18 4 V52 M62 4 V52"],
    "study":["M4 50 L18 24 H44 L58 50 Z","M20 8 H40 L46 22 H14 Z M54 44 H72 V50 H54 Z","M63 44 L58 28 L40 10 M14 22 H46 M26 22 Q30 28 34 22 M6 51 H74"],
    "reading":["M8 40 H70 V50 H8 Z M16 22 L56 12 L58 20 L18 30 Z","M14 30 H64 V40 H14 Z","M8 40 H70 M62 44 H70 M62 47 H70 M14 30 H64 M24 30 V40 M18 26 L56 16"],
    "due":["M20 8 H60 L64 30 H16 Z","M6 30 H74 L68 50 H12 Z","M6 30 H74 M12 38 H68 M40 6 V20 Q40 24 44 20 V10"],
    "revision":["M10 16 L50 6 L58 38 L18 48 Z","M26 14 H70 V48 H26 Z","M62 48 L70 40 M38 36 Q48 20 58 32 M58 32 V25 M58 32 H51 M18 48 L26 46"],
    "classroom":["M8 6 H72 V38 H8 Z","M12 10 H68 V34 H12 Z","M20 38 L12 52 M60 38 L68 52 M40 38 V50 M8 41 H72 M18 26 Q26 16 34 24 Q42 30 50 20"],
    "handouts":["M14 12 L52 4 L62 44 L24 52 Z","M22 14 H64 V50 H22 Z","M36 10 H50 V18 H36 Z M38 10 L34 5 M48 10 L52 5 M56 50 L64 42"],
    "assessment":["M14 24 Q14 6 32 6 Q50 6 50 24 Q50 42 32 42 Q14 42 14 24 Z","M42 40 L48 34 L66 47 L60 53 Z","M14 24 Q14 6 32 6 Q50 6 50 24 Q50 42 32 42 Q14 42 14 24 Z M22 20 Q24 14 30 12"],
    "catchup":["M18 14 Q18 6 26 6 H54 Q62 6 62 14 V50 H18 Z","M24 32 H56 V50 H24 Z","M34 6 Q40 3 46 6 M18 22 H62 M24 32 H56 M30 40 H50"],
    "timetable":["M10 10 H70 V52 H10 Z","M14 14 H66 V48 H14 Z","M24 6 V18 M40 6 V18 M56 6 V18 M14 24 H66 M40 24 V48"],
    "lesson":["M24 38 Q24 14 40 14 Q56 14 56 38 L62 44 H18 Z","M36 4 H44 V14 H36 Z M36 44 H44 V50 H36 Z","M18 44 H62 M30 30 Q32 22 38 20 M36 14 H44"],
    "availability":["M18 4 H62 V52 H18 Z","M18 4 L40 10 V48 L18 52 Z","M34 30 H36 M54 10 V16 M48 16 H60 V28 H48 Z M14 52 H66"],
    "fees":["M8 16 H62 V50 H8 Z","M44 26 H70 V40 H44 Z","M14 16 L18 8 H58 L62 16 M8 24 H62 M53 33 H55"],
    "review":["M8 20 H34 V36 Q34 42 28 42 H14 Q8 42 8 36 Z M46 20 H72 V36 Q72 42 66 42 H52 Q46 42 46 36 Z","M6 16 H74 V22 H6 Z","M34 26 Q40 20 46 26 M6 18 L5 10 M74 18 L75 10 M14 32 L20 28 M52 32 L58 28"],
    "tests":["M12 7 H24 V40 Q18 52 12 40 Z M34 7 H46 V40 Q40 52 34 40 Z M56 7 H68 V40 Q62 52 56 40 Z","M12 27 H24 V40 Q18 52 12 40 Z M34 16 H46 V40 Q40 52 34 40 Z M56 34 H68 V40 Q62 52 56 40 Z","M10 7 H26 M32 7 H48 M54 7 H70 M5 22 H75 M7 22 V50 H73 V22 M16 13 H21 M59 28 H64"],
    "requests":["M8 22 L40 12 L72 22 V42 L40 52 L8 42 Z","M40 32 L72 22 V42 L40 52 Z","M8 22 L40 32 L72 22 M40 32 V52 M32 20 L48 15 M34 19 V8 L48 4 V15"],
    "usage":["M16 8 H58 L54 50 H20 Z","M18 28 H56 L54 50 H20 Z","M58 14 Q72 14 70 28 Q68 38 56 38 M16 8 L10 4 M24 16 H32 M24 22 H30"],
    "next":["M14 12 L62 6 L68 50 L20 52 Z","M34 10 Q34 4 40 4 Q46 4 46 10 Q46 14 40 14 Q34 14 34 10 Z","M56 51 Q60 44 67 44 M40 14 V20","You have no open tasks.","Add the next thing you want to work on."],
    "week":["M12 6 H66 V50 H12 Z","M12 6 H22 V50 H12 Z M56 6 H60 V50 H56 Z","M66 9 H70 V47 H66 M70 12 H73 V44 H70 M30 50 V53 M22 18 H48"],
    "tasks":["M8 22 H72 V50 H8 Z","M6 18 H74 V28 H6 Z","M28 18 V8 H52 V18 M36 28 V34 H44 V28 M8 40 H72","Pick a task","Write one thing to do and choose when to start."],
    "tasks-checkout":["M8 12 Q8 6 14 6 H64 Q72 6 72 14 V22 Q72 28 64 28 H40 L46 50 H30 L26 28 H14 Q8 28 8 22 Z","M28 32 H42 L46 50 H32 Z","M26 28 H40 M16 14 H54 M16 21 H46 M36 28 Q32 33 36 37","Set up the till","Note the item, price and payment method to check."],
    "tasks-inventory":["M8 20 L40 10 L72 20 V42 L40 52 L8 42 Z","M40 30 L72 20 V42 L40 52 Z","M8 20 L40 30 L72 20 M40 30 V52 M8 31 L40 41 L72 31 M8 20 L5 9 M72 20 L76 9","Restock an item","Name the item, quantity and supplier to contact."],
    "tasks-reconciliation":["M10 14 H70 L76 40 H4 Z","M4 40 H76 V50 H4 Z","M24 14 L20 40 M40 14 V40 M56 14 L60 40 M34 45 H46","Count the till","Count the cash by note and coin, then compare with sales."],
    "tasks-returns":["M10 26 H44 V50 H10 Z","M10 26 L20 18 H54 L44 26 Z M44 26 L54 18 V42 L44 50 Z","M60 40 V20 Q60 8 48 8 H28 M34 3 L28 8 L34 13 M27 26 V34","Handle a return","Record the item, the reason and whether to refund or swap."],
    "tasks-expiry":["M14 22 H40 V52 H14 Z M18 10 H36 L40 22 H14 Z","M40 22 L54 16 V46 L40 52 Z M36 10 L48 6 L54 16 L40 22 Z M64 46 Q67 38 70 46 Z","M18 6 H36 V10 M60 12 H74 M60 50 H74 M62 12 Q67 31 72 12 M62 50 Q67 31 72 50","Check use-by dates","Pick a shelf or fridge and note anything due within a week."],
    "tasks-loyalty":["M6 20 L66 6 L74 38 L14 52 Z","M16 34 C16 29 24 29 24 34 C24 39 16 39 16 34 Z M30 30 C30 25 38 25 38 30 C38 35 30 35 30 30 Z","M44 27 C44 22 52 22 52 27 C52 32 44 32 44 27 Z M58 24 C58 19 66 19 66 24 C66 29 58 29 58 24 Z","Reward a regular","Decide what a full card earns and when to offer it."],
    "tasks-campaigns":["M18 6 Q32 2 44 8 Q58 14 72 8 V30 Q58 36 44 30 Q32 24 18 28 Z","M18 18 Q32 14 44 20 Q58 26 72 20 V30 Q58 36 44 30 Q32 24 18 28 Z","M16 4 V52 M9 52 H24 M18 6 Q32 2 44 8 Q58 14 72 8","Plan a campaign","Write the message, audience and launch date."],
    "tasks-social-posts":["M8 16 L26 12 L30 38 L12 42 Z M31 18 H51 V46 H31 Z M54 12 L72 16 L68 42 L50 38 Z","M10 19 L25 16 L27 31 L12 34 Z M34 21 H48 V37 H34 Z M56 16 L70 19 L68 34 L53 31 Z","M4 8 Q40 22 76 8 M17 10 V16 M41 13 V20 M63 10 V16","Schedule a post","Choose the day, the photo and a line of caption."],
    "tasks-pipeline":["M10 48 L18 24 H62 L70 48 Z","M8 16 Q8 8 18 8 H62 Q72 8 72 16 V20 H58 V14 H22 V20 H8 Z","M30 36 Q30 28 40 28 Q50 28 50 36 Q50 44 40 44 Q30 44 30 36 Z M32 24 V14 M48 24 V14","Follow up a lead","Add the contact name and what to ask on the next call."],
    "tasks-research":["M8 22 H34 V50 H8 Z M46 22 H72 V50 H46 Z","M12 8 H30 V22 H12 Z M50 8 H68 V22 H50 Z M34 26 H46 V38 H34 Z","M8 42 H34 M46 42 H72 M40 26 V20 M14 30 V38 M52 30 V38","Scout the market","Write one question to answer and where you will look."],
    "tasks-brand-assets":["M14 24 H50 V48 Q50 52 46 52 H18 Q14 52 14 48 Z","M24 12 H40 V24 H24 Z M14 38 H50 V48 Q50 52 46 52 H18 Q14 52 14 48 Z","M34 28 L66 8 M62 6 L70 12 M66 9 L74 4 M14 30 H50","Add a brand asset","Name the file, where it lives and when to use it."],
    "tasks-spend":["M12 30 C12 14 62 14 62 30 C62 46 12 46 12 30 Z","M18 40 H26 V50 H18 Z M46 40 H54 V50 H46 Z M62 24 H70 V36 H62 Z M24 18 L30 8 L36 18 Z","M32 20 H44 M38 4 V14 M50 28 V30","Set a budget","Write the amount, what it covers and what result you expect."],
    "tasks-dispatch":["M6 24 L74 6 L52 46 L36 34 Z","M36 34 L74 6 L30 50 Z","M36 34 L74 6 M36 34 L30 50 L42 39","Send an order","Enter the customer, address and delivery date."],
    "tasks-production":["M20 42 L14 20 Q12 4 30 4 Q46 4 46 18 L54 12 Q66 8 64 20 L54 34 L58 42 Z","M18 40 H60 V52 H18 Z","M26 12 L32 36 M36 10 L42 36 M46 22 L48 34 M18 46 H60","Schedule a batch","Write what to make, how many and by when."],
    "tasks-balances":["M20 10 Q20 4 26 4 H54 Q60 4 60 10 V46 Q60 52 54 52 H26 Q20 52 20 46 Z","M26 10 H54 V22 H26 Z M60 18 L74 22 V40 L60 36 Z","M28 30 H34 M37 30 H43 M46 30 H52 M28 37 H34 M37 37 H43 M46 37 H52 M28 44 H52","Collect a payment","Note who owes, the amount and the due date."],
    "tasks-purchasing":["M14 10 H72 L64 34 H20 Z","M20 46 C20 41 28 41 28 46 C28 51 20 51 20 46 Z M54 46 C54 41 62 41 62 46 C62 51 54 51 54 46 Z","M4 6 H12 L22 40 H64 M24 22 H66 M36 10 L38 34 M52 10 L50 34","Place an order","List what to buy, from whom and the most you will pay."],
    "tasks-rota":["M10 28 C10 2 50 2 50 28 C50 54 10 54 10 28 Z","M56 14 H72 V50 H56 Z","M30 28 V14 M30 28 L40 34 M60 22 H68 M60 30 H68 M60 38 H68","Fill a shift","Choose the day, the hours and who can cover it."],
    "tasks-quality":["M14 46 H62 V52 H14 Z M44 46 Q56 34 50 16 L44 20 Q48 34 38 42 Z","M24 8 L34 4 L44 30 L34 34 Z","M20 38 H46 M30 34 V38 M22 9 L31 5 M38 30 L52 24 M48 46 V40","Run a quality check","Describe what to inspect and what counts as a pass."],
    "tasks-quotes":["M14 10 L56 4 L66 46 L24 52 Z","M20 13 L52 9 L54 19 L22 23 Z","M24 30 L58 25 M26 38 L60 33 M35 28 L38 46 M47 26 L50 44","Price a new brief","Write the scope, then add a figure and a send date."],
    "tasks-approvals":["M30 32 L18 52 L26 49 L30 53 L38 36 Z M50 32 L62 52 L54 49 L50 53 L42 36 Z","M40 4 Q48 4 52 10 Q60 14 60 22 Q60 30 52 34 Q48 40 40 40 Q32 40 28 34 Q20 30 20 22 Q20 14 28 10 Q32 4 40 4 Z","M40 12 Q50 12 50 22 Q50 32 40 32 Q30 32 30 22 Q30 12 40 12 Z","Request a sign-off","Name the client, the item to approve and the deadline."],
    "tasks-invoices":["M15 5 H57 V52 L50 47 L43 52 L36 47 L29 52 L22 47 L15 52 Z","M36 22 H72 V44 H36 Z M21 10 H31 V17 H21 Z","M36 28 H72 M42 38 H50 M21 24 H30 M21 30 H30 M21 36 H27 M39 13 H50","Bill a finished job","Add the client, amount and the date payment is due."],
    "tasks-scope":["M6 40 L66 20 L70 30 L10 50 Z","M38 6 H44 L56 38 L52 40 L41 14 L30 40 L26 38 Z","M18 42 L17 39 M30 38 L28 33 M42 34 L41 31 M54 30 L52 25 M41 3 V6","Check a change in scope","Compare the request with the work agreed in the brief."],
    "tasks-retainers":["M8 22 L54 12 L72 40 L26 50 Z","M24 18 L46 13 L50 24 L28 30 Z","M28 17 L34 5 H40 L44 14 M14 30 L56 21 M20 40 L62 30","Plan this month's retainer","List the hours or deliverables agreed for this period."],
    "tasks-portfolio":["M6 16 H74 V50 H6 Z","M6 16 H74 V26 H6 Z M30 16 V8 Q30 5 33 5 H47 Q50 5 50 8 V16 H45 V10 H35 V16 Z","M36 26 H44 V32 H36 Z M12 44 H68","Add a piece to the portfolio","Pick the project, write a caption and choose the images."],
    "tasks-assignments":["M16 36 L50 8 L62 20 L28 48 Z","M16 36 L28 48 L14 49 Z M50 8 L62 20 L68 15 L56 3 Z","M22 42 L56 14 M45 12 L57 24","Plan an assignment","Add the question, the due date and the word limit."],
    "tasks-sources":["M6 14 Q22 8 40 16 Q58 8 74 14 V46 Q58 40 40 48 Q22 40 6 46 Z","M6 46 Q22 40 40 48 Q58 40 74 46 V50 Q58 44 40 52 Q22 44 6 50 Z M52 11 H60 V30 L56 26 L52 30 Z","M40 16 V48 M12 22 Q22 19 32 23 M12 30 Q22 27 32 31 M48 34 Q58 31 68 34","Add a source","Record the title, author and the page you need."],
    "tasks-revision":["M14 14 H59 V30 H14 Z M5 40 H67 V49 H5 Z","M59 14 H73 V30 H59 Z M7 23 L14 19 V30 H7 Z M5 40 H44 V49 H5 Z","M20 14 V30 M58 14 V30 M7 27 H4 M24 21 H37 M5 49 H72","Practise a topic","Choose a topic, the questions to try and a day to start."],
    "tasks-lectures":["M26 22 H54 L50 50 H30 Z","M12 22 L20 10 H60 L68 22 Z M22 50 H58 V53 H22 Z","M28 32 H52 M58 10 Q60 4 66 4 M32 16 H48","Write up a lecture","Add the module, the date and the main points to cover."],
    "tasks-teams":["M6 12 H38 V24 Q30 24 30 30 Q30 36 38 36 V48 H6 Z","M42 12 H74 V48 H42 V36 Q34 36 34 30 Q34 24 42 24 Z","M8 52 H72 M76 14 V46","Split up the group work","List each part and who in the group is taking it."],
    "tasks-exams":["M22 30 C22 20 30 12 40 12 C50 12 58 20 58 30 C58 40 50 48 40 48 C30 48 22 40 22 30 Z","M14 16 Q16 6 26 6 Z M66 16 Q64 6 54 6 Z M28 46 L22 53 H26 L32 48 Z M52 46 L58 53 H54 L48 48 Z","M40 30 V20 M40 30 L48 34 M36 6 H44 M40 6 V12","Prepare for an exam","Add the paper, the date and the topics to go over first."],
    "tasks-lessons":["M6 14 Q6 8 12 8 H64 Q72 8 74 18 V40 H6 Z","M6 30 H74 V40 H6 Z M14 44 Q14 38 20 38 Q26 38 26 44 Q26 50 20 50 Q14 50 14 44 Z M52 44 Q52 38 58 38 Q64 38 64 44 Q64 50 58 50 Q52 50 52 44 Z","M12 14 H58 V24 H12 Z M24 14 V24 M36 14 V24 M48 14 V24 M64 14 V30","Plan a class","Set the subject, day and start time."],
    "tasks-resources":["M22 6 L46 4 L48 30 L24 32 Z M30 10 L56 8 L58 32 L32 34 Z","M14 24 L50 18 L66 28 V48 L30 53 L14 46 Z","M14 24 L30 32 V53 M30 32 L50 18 M38 44 L56 40","Add a teaching resource","Note what it is, which class uses it and where it lives."],
    "tasks-assessment":["M8 6 H72 V11 H8 Z M8 45 H72 V50 H8 Z M12 12 H19 V44 H12 Z M56 12 H63 V44 H56 Z","M22 14 H31 V22 H22 Z M34 14 H43 V22 H34 Z M34 34 H43 V42 H34 Z M46 34 H55 V42 H46 Z M22 24 H31 V32 H22 Z","M8 8 V48 M72 8 V48 M9 18 H71 M9 28 H71 M9 38 H71","Mark an assessment","Add the task, the marking scheme and the return date."],
    "tasks-attendance":["M6 50 Q6 26 16 26 Q26 26 26 50 Z M30 50 Q30 24 40 24 Q50 24 50 50 Z M54 50 Q54 26 64 26 Q74 26 74 50 Z","M10 16 Q10 10 16 10 Q22 10 22 16 Q22 22 16 22 Q10 22 10 16 Z M34 14 Q34 8 40 8 Q46 8 46 14 Q46 20 40 20 Q34 20 34 14 Z M58 16 Q58 10 64 10 Q70 10 70 16 Q70 22 64 22 Q58 22 58 16 Z","M4 50 H76 M12 30 L16 34 L20 30 M36 28 L40 32 L44 28 M60 30 L64 34 L68 30","Take attendance","Choose the session and list who should be there."],
    "tasks-families":["M14 22 Q14 10 28 10 H58 Q70 10 70 22 V42 H14 Z","M37 42 H45 V53 H37 Z M64 22 V5 H75 V12 H67 V22 Z","M14 22 Q14 10 28 10 Q42 10 42 22 V42 M20 26 H36","Send a family update","Name the family, the point to share and when to send it."],
    "tasks-objectives":["M10 30 Q10 6 34 6 Q58 6 58 30 Q58 52 34 52 Q10 52 10 30 Z","M22 30 Q22 18 34 18 Q46 18 46 30 Q46 40 34 40 Q22 40 22 30 Z","M34 30 L72 12 M62 10 L68 15 L66 22 M28 30 H40","Set a learning objective","Write what the learner should be able to do by the end."],
    "tasks-availability":["M8 12 H72 V36 H8 Z","M34 36 H46 L50 46 H30 Z M20 46 H60 V52 H20 Z","M8 12 L14 6 H66 L72 12 M12 16 H68 V32 H12 Z","Set your availability","Add the days and hours you can take on work."],
    "tasks-sessions":["M10 27 Q10 4 40 4 Q70 4 70 27 H62 Q62 12 40 12 Q18 12 18 27 Z","M10 25 H24 V46 H15 Q8 46 8 37 V30 Z M70 25 H56 V46 H65 Q72 46 72 37 V30 Z M34 46 H46 V53 H34 Z","M16 25 V40 M64 25 V41 Q64 50 46 50 M29 18 Q40 13 51 18","Plan a session","Choose the learner, the time and the topic to cover."],
    "tasks-progress":["M40 30 Q22 30 18 14 Q36 12 40 30 Z M40 24 Q46 8 64 8 Q62 24 40 24 Z","M24 34 H56 L52 52 H28 Z","M40 34 V18 M22 34 H58 M24 16 Q32 20 40 30 M62 10 Q52 16 40 24","Note learner progress","Record what improved and what to practise next."],
    "tasks-self-study":["M56 28 L70 26 L74 50 H44 Z M31 39 L40 36 H55 L50 50 H31 Z","M48 14 L62 8 L70 26 L56 28 Z M10 50 H29 V45 H10 Z","M22 45 L30 24 L52 12 M30 24 Q30 20 34 22 M30 50 H66 M39 40 H52 M39 44 H48","Plan a revision block","Pick one topic and a quiet time to work through it."],
    "tasks-worksheets":["M10 26 Q10 18 18 18 H62 Q70 18 70 26 V44 Q70 50 62 50 H18 Q10 50 10 44 Z","M28 18 L52 6 L56 12 L32 24 Z","M12 30 H68 M58 26 V34 M52 6 L60 4 L56 12","Prepare a worksheet kit","List the sheets, the level and the copies needed."],
    "tasks-fees":["M14 22 Q14 16 28 16 Q42 16 42 22 V46 Q42 52 28 52 Q14 52 14 46 Z","M42 30 Q42 24 56 24 Q70 24 70 30 V46 Q70 52 56 52 Q42 52 42 46 Z","M14 22 Q14 28 28 28 Q42 28 42 22 M14 32 Q28 38 42 32 M14 41 Q28 47 42 41 M48 38 H64","Record a session fee","Note who paid, the amount in ringgit and the session date."],
    "tasks-features":["M18 12 H70 V44 H18 Z","M10 10 Q10 6 18 6 Q26 6 26 10 V46 Q26 50 18 50 Q10 50 10 46 Z","M34 20 H60 V36 H34 Z M47 20 V36 M10 10 Q18 14 26 10","Draft a feature brief","Describe the problem and how you will test the change."],
    "tasks-runs":["M22 20 H52 V44 H22 Z","M28 6 H46 V18 H28 Z M54 28 H62 V24 H70 V40 H62 V36 H54 Z","M33 12 H35 M39 12 H41 M28 50 V44 M46 50 V44 M30 30 H44","Plan an agent run","Describe the job, the inputs and what a good result is."],
    "tasks-releases":["M40 4 Q54 16 52 36 H28 Q26 16 40 4 Z","M28 26 L18 40 L28 38 Z M52 26 L62 40 L52 38 Z M34 36 H46 L40 50 Z","M36 18 Q36 14 40 14 Q44 14 44 18 Q44 22 40 22 Q36 22 36 18 Z M30 30 H50","Prepare a release","List the tests to run and the version to ship."],
    "tasks-feedback":["M40 12 Q62 12 62 34 Q62 52 40 52 Q18 52 18 34 Q18 12 40 12 Z","M40 18 Q20 18 20 34 Q20 50 40 50 Z M32 13 Q32 5 40 5 Q48 5 48 13 Z","M40 14 V52 M18 26 L8 20 M18 36 L6 36 M20 46 L10 52 M62 26 L72 20 M62 36 L74 36 M60 46 L70 52","Track a bug","Write the steps, what you expected and what happened."],
    "tasks-usage":["M8 44 Q8 10 40 10 Q72 10 72 44 Z","M6 44 H74 V52 H6 Z","M40 44 L56 22 M16 36 L22 38 M40 16 V22 M64 36 L58 38","Check model usage","Write down the period to review and the limit to keep."],
    "tasks-decisions":["M14 10 H54 L62 17 L54 24 H14 Z","M66 28 H26 L18 35 L26 42 H66 Z","M40 4 V53 M32 53 H48","Log a decision","Record the choice, the reason and who agreed to it."],
    "tasks-inbox":["M6 30 L40 18 L74 30 L40 44 Z","M6 30 V38 L40 52 L74 38 V30 L40 44 Z","M22 28 L44 20 L58 26 L36 34 Z M40 44 V52","Add a task","Write the next action and, if it helps, a due date."],
  };
  function picture(key,compact=false){
    const entry=drawings[key]||widgetTools.get(key)?.drawing;
    if(!entry)return '';
    const [base,spot,line]=entry;
    const style=compact?'wh-mark wc-compact':'wc-object';
    return '<svg viewBox="0 0 80 56" aria-hidden="true" focusable="false" class="'+style+'">'+
      '<path class="wc-wash" d="'+base+'"/><path class="wc-spot" d="'+spot+'"/>'+
      '<path class="wc-line" d="'+line+'"/></svg>';
  }

  // A separate cover for each module. SVG paint servers share a document
  // namespace, so their IDs must remain distinct when all 49 are on screen.
  function listArt(key){
    if(typeof key!=='string'||!key.startsWith('tasks-')||!Object.hasOwn(drawings,key))return '';
    const [wash,solid,line]=drawings[key];
    const ink='var(--object-accent,#ed4929)';
    const paint=name=>'url(#'+key+'-'+name+')';
    const rings=Array.from({length:8},(_,i)=>72+15*i);
    const loop=rings.map(x=>'M'+x+' 33c-2-6-3-18 1-22q5-4 6 10').join('');
    const hole=rings.map(x=>'M'+(x-3)+' 33a3.4 4 0 1 0 6.8 0a3.4 4 0 1 0-6.8 0').join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 200" class="edition-art" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="${key}-shadow">
          <stop stop-color="#2e2720" stop-opacity=".36"/><stop offset=".64" stop-color="#453626" stop-opacity=".2"/>
          <stop offset="1" stop-color="#493d30" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="${key}-sheets" x2="0" y2="1">
          <stop stop-color="#beb29d"/><stop offset=".74" stop-color="#f6f0df"/>
          <stop offset=".965" stop-color="#bfb6a6"/><stop offset=".99" stop-color="#f1eada"/><stop offset="1" stop-color="#978c7f"/>
        </linearGradient>
        <linearGradient id="${key}-linen" x2=".67" y2="1">
          <stop stop-color="#fffefa"/><stop offset=".5" stop-color="#fcf7eb"/>
          <stop offset=".94" stop-color="#ece3ce"/><stop offset="1" stop-color="#fffcef"/>
        </linearGradient>
        <linearGradient id="${key}-steel" x2=".022" y2="1">
          <stop stop-color="#47505a"/><stop offset=".09" stop-color="#fff"/><stop offset=".2" stop-color="#aab3ba"/>
          <stop offset=".42" stop-color="#555c63"/><stop offset=".54" stop-color="#fefefd"/>
          <stop offset=".72" stop-color="#a6a8a7"/><stop offset=".96" stop-color="#35393d"/>
        </linearGradient>
        <linearGradient id="${key}-glaze" x2="0" y2="1">
          <stop stop-color="#fff" stop-opacity=".55"/><stop offset=".18" stop-color="#fff" stop-opacity="0"/>
          <stop offset=".9" stop-color="#211812" stop-opacity=".12"/><stop offset="1" stop-color="#131008" stop-opacity=".45"/>
        </linearGradient>
      </defs>
      <ellipse cx="136" cy="181" rx="102" ry="15" fill="${paint('shadow')}"/>
      <g transform="rotate(-5 128 100)">
        <rect x="61" y="26" width="137" height="161" rx="10" fill="#231f1a" opacity=".1"/>
        <rect x="59" y="24" width="137" height="161" rx="9" fill="#33363a"/>
        <rect x="59" y="22" width="136" height="160" rx="8" fill="${paint('sheets')}"/>
        <path d="M64 179h119q10 0 10-9V29M63 181h122q9 0 9-8V31" fill="none" stroke="#8f826a" stroke-width=".7" opacity=".65"/>
        <rect x="184" y="56" width="23" height="31" rx="5" fill="${ink}"/>
        <rect x="184" y="56" width="23" height="31" rx="5" fill="${paint('glaze')}"/>
        <path d="M200 64v15m3-15v15" stroke="#fff" opacity=".46"/>
        <rect x="56" y="21" width="136" height="156" rx="8" fill="#ac9e86"/>
        <rect x="56" y="20" width="135" height="155" rx="8" fill="${paint('linen')}" stroke="#cabda9" stroke-width=".8"/>
        <path d="M57 164V29q0-8 8-8h116" fill="none" stroke="#fff" stroke-width="1.7"/>
        <path d="M57 44h133" stroke="#b9ad94" stroke-width=".7" stroke-dasharray="2 1.5"/>
        <path d="M57 45h133" stroke="#fff" opacity=".9"/>
        <path d="${hole}" fill="#25262a" stroke="#fff" stroke-width="1.3"/>
        <g fill="none" stroke-linecap="round">
          <path d="${loop}" transform="translate(2 2)" stroke="#6a5845" stroke-width="5" opacity=".14"/>
          <path d="${loop}" stroke="#414043" stroke-width="5"/>
          <path d="${loop}" stroke="${paint('steel')}" stroke-width="4"/>
          <path d="${loop}" transform="translate(-1)" stroke="#fff" stroke-width=".7" opacity=".7"/>
        </g>
        <g transform="translate(72 52) scale(1.29)" stroke-linejoin="round" stroke-linecap="round">
          <path d="${wash}" fill="${ink}" opacity=".18"/>
          <path d="${solid}" fill="${ink}"/>
          <path d="${line}" fill="none" stroke="#343639" stroke-width="2"/>
        </g>
        <path d="M72 137h103m-103 10h103m-103 10h74" stroke="#9c917f" opacity=".66"/>
        <path d="M72 138h103m-103 10h103m-103 10h74" stroke="#fff" opacity=".82"/>
        <circle cx="170" cy="157" r="4" fill="${ink}"/>
      </g>
    </svg>`;
  }

  // Repeated panels must never share their SVG gradients or clip paths.
  const objects=__WIDGET_OBJECTS__;
  const objectArt=key=>objects[key]||listArt(key);
  let instance=0;
  function panelArt(key){
    const object=objectArt(key);
    if(!object)return picture(key);
    return unique(object).replace('class="edition-art"','class="wc-object edition-art"');
  }
  function unique(object){
    const prefix='wc-'+(++instance)+'-';
    return object
      .replaceAll('id="','id="'+prefix).replaceAll('url(#','url(#'+prefix).replaceAll('href="#','href="#'+prefix);
  }

  // Keep the existing editor, keyboard order, live values and empty actions.
  // A slot that no longer matches simply renders the original widget.
  function decorate(key,w,body){
    if(currentSettings()[key]?.appearance?.style==='basic')return body;
    if(body.startsWith('<div class="wh-records">'))return body;
    const art=panelArt(w.key);
    if(!art)return body;
    const beside=m=>'<div class="wc-beside">'+m+art+'</div>';
    switch(key){
      case 'stock':case 'receipts':case 'sales':
        return body.replace(/<p class="wh-empty">[^<]+<\/p>/,beside);
      case 'social':case 'leads':case 'week':
        return body.replace(/<p>(?:Pick a date|No posts planned|Add an enquiry|No open leads|Choose a day)[^<]*<\/p>/,beside);
      case 'pos':
        return body.replace('<div class="rk-empty">'+icon('box'),'<div class="rk-empty">'+art);
      case 'study':
        return body.replace(/<span>Use \+ to plan [^<]+<\/span>/,beside);
      case 'timetable':
        return body.replace(/<small class="tut-hint">(.+?)Use \+ to reserve/,m=>m.replace(icon('lock'),art));
      case 'classroom':
        return body.replace('What will the class learn?</strong></span>',m=>m+art);
      case 'handouts':
        return body.replace(/<strong>Write a question<\/strong><p>Leave space[^<]+<\/p>/,beside);
      case 'review':
        return body.includes('studio-empty-code')?body.replace('Review checklist</div>','Review checklist'+art+'</div>'):body;
      case 'proofs':
        return body.replace('<span aria-hidden="true"><i></i><i></i><i></i></span>',art);
      case 'requests':
        return body.replace(/<p class="studio-note">[^<]+<\/p>/g,m=>
          '<div class="wc-beside">'+m+(m.includes('reproduce')?picture('tasks-feedback'):art)+'</div>');
      case 'scope':case 'balance':case 'hours':case 'tests':case 'usage':
        return body.replace(/^(<span class="studio-label">[^<]+<\/span><p class="studio-note">[^<]+<\/p>)/,
          m=>'<div class="wc-first">'+m+art+'</div>');
      default:
        return body.replace(/<div class="(?:stu-empty|cmx-start|teach-empty|tut-empty)">/,m=>m+art);
    }
  }

  // Count only the records already visible to this list, before pagination.
  // Values stay in their own row, never added across mixed units or modules.
  function list(key,rows,style){
    const art=style==='basic'?'':rows.length&&style!=='3d'?picture(key):panelArt(key);
    const area=key.startsWith('tasks-')?modules.get(key.slice(6))?.role:'';
    const group=area?' data-wc-area="'+esc(area)+'"':'';
    if(!rows.length){
      const [,,,title,hint]=drawings[key]||drawings.tasks;
      return '<div class="wc-first"'+group+'><b>'+esc(title)+'</b><p class="wh-empty">'+esc(hint)+'</p>'+art+'</div>';
    }
    let done=0,started=0;
    for(const r of rows){
      if(r.stage===2)done++;
      if(r.stage===1)started++;
    }
    const counts=[rows.length-done-started,started,done];
    const status=counts.map((n,i)=>n?n+' '+states[i].toLowerCase():'').filter(Boolean);
    const ribbon=area?'<span class="wc-ribbon" aria-hidden="true">'+counts.map((n,i)=>
      n?'<i data-wc-stage="'+i+'" style="flex-grow:'+n+'"></i>':'').join('')+'</span>':'';
    return '<div class="wc-status"'+group+'>'+art+'<span>'+status.join(' · ')+ribbon+'</span></div>';
  }
  decorate.list=list;
  decorate.objectArt=objectArt;
  decorate.unique=unique;
  decorate.panelArt=panelArt;
  decorate.hasArt=key=>Object.hasOwn(objects,key);
  decorate.picture=picture;
  return decorate;
})();
