/**
 * currencies.ts
 *
 * What it does: the list of currencies a rate, a cost or an organisation's main currency may be in (DECISIONS 488): the ISO 4217 codes in use, each with its name.
 * Who calls it: the currency field (app/shared/currency-field.ts) and any rule that checks a code. Depends on: nothing. Pure.
 *
 * Rules:
 * - Rule: a currency is one of these codes, in capitals. Three letters that are not a currency ("XYZ", "UKP") are refused.
 * - Rule: the list is fixed in the code, so it is the same in every organisation. A new currency is added here.
 * - Not here yet: exchange rates. When they come, a rate is locked on the day an agreement is approved (roadmap FX1).
 */

export const CURRENCIES: readonly (readonly [string, string])[] = [
  ["GBP", "Pound sterling"], ["USD", "US dollar"], ["EUR", "Euro"], ["PKR", "Pakistani rupee"], ["NOK", "Norwegian krone"], ["CAD", "Canadian dollar"], ["AUD", "Australian dollar"],
  ["AED", "UAE dirham"], ["AFN", "Afghan afghani"], ["ALL", "Albanian lek"], ["AMD", "Armenian dram"], ["AOA", "Angolan kwanza"], ["ARS", "Argentine peso"], ["AZN", "Azerbaijani manat"],
  ["BAM", "Bosnia and Herzegovina mark"], ["BDT", "Bangladeshi taka"], ["BGN", "Bulgarian lev"], ["BHD", "Bahraini dinar"], ["BIF", "Burundian franc"], ["BND", "Brunei dollar"], ["BOB", "Bolivian boliviano"],
  ["BRL", "Brazilian real"], ["BWP", "Botswana pula"], ["BYN", "Belarusian ruble"], ["CDF", "Congolese franc"], ["CHF", "Swiss franc"], ["CLP", "Chilean peso"], ["CNY", "Chinese yuan"],
  ["COP", "Colombian peso"], ["CZK", "Czech koruna"], ["DJF", "Djiboutian franc"], ["DKK", "Danish krone"], ["DZD", "Algerian dinar"], ["EGP", "Egyptian pound"], ["ERN", "Eritrean nakfa"],
  ["ETB", "Ethiopian birr"], ["FJD", "Fijian dollar"], ["GEL", "Georgian lari"], ["GHS", "Ghanaian cedi"], ["GMD", "Gambian dalasi"], ["GNF", "Guinean franc"], ["HKD", "Hong Kong dollar"],
  ["HUF", "Hungarian forint"], ["IDR", "Indonesian rupiah"], ["ILS", "Israeli new shekel"], ["INR", "Indian rupee"], ["IQD", "Iraqi dinar"], ["IRR", "Iranian rial"], ["ISK", "Icelandic krona"],
  ["JOD", "Jordanian dinar"], ["JPY", "Japanese yen"], ["KES", "Kenyan shilling"], ["KGS", "Kyrgyz som"], ["KHR", "Cambodian riel"], ["KMF", "Comorian franc"], ["KRW", "South Korean won"],
  ["KWD", "Kuwaiti dinar"], ["KZT", "Kazakhstani tenge"], ["LBP", "Lebanese pound"], ["LKR", "Sri Lankan rupee"], ["LRD", "Liberian dollar"], ["LYD", "Libyan dinar"], ["MAD", "Moroccan dirham"],
  ["MDL", "Moldovan leu"], ["MGA", "Malagasy ariary"], ["MKD", "Macedonian denar"], ["MMK", "Myanmar kyat"], ["MNT", "Mongolian togrog"], ["MRU", "Mauritanian ouguiya"], ["MUR", "Mauritian rupee"],
  ["MVR", "Maldivian rufiyaa"], ["MWK", "Malawian kwacha"], ["MXN", "Mexican peso"], ["MYR", "Malaysian ringgit"], ["MZN", "Mozambican metical"], ["NAD", "Namibian dollar"], ["NGN", "Nigerian naira"],
  ["NPR", "Nepalese rupee"], ["NZD", "New Zealand dollar"], ["OMR", "Omani rial"], ["PEN", "Peruvian sol"], ["PHP", "Philippine peso"], ["PLN", "Polish zloty"], ["QAR", "Qatari riyal"],
  ["RON", "Romanian leu"], ["RSD", "Serbian dinar"], ["RUB", "Russian ruble"], ["RWF", "Rwandan franc"], ["SAR", "Saudi riyal"], ["SDG", "Sudanese pound"], ["SEK", "Swedish krona"],
  ["SGD", "Singapore dollar"], ["SLE", "Sierra Leonean leone"], ["SOS", "Somali shilling"], ["SSP", "South Sudanese pound"], ["SYP", "Syrian pound"], ["THB", "Thai baht"], ["TJS", "Tajikistani somoni"],
  ["TMT", "Turkmenistan manat"], ["TND", "Tunisian dinar"], ["TRY", "Turkish lira"], ["TWD", "New Taiwan dollar"], ["TZS", "Tanzanian shilling"], ["UAH", "Ukrainian hryvnia"], ["UGX", "Ugandan shilling"],
  ["UZS", "Uzbekistani som"], ["VND", "Vietnamese dong"], ["XAF", "Central African CFA franc"], ["XOF", "West African CFA franc"], ["YER", "Yemeni rial"], ["ZAR", "South African rand"], ["ZMW", "Zambian kwacha"],
];

const CODES = new Set(CURRENCIES.map(([c]) => c));
/** Is this a currency code OUTCOMES knows? Capitals only: tidy the text first with `tidyCurrency`. */
export const isCurrency = (code: string): boolean => CODES.has(code);
/** What a person typed, as a code: trimmed, in capitals. "gbp " is GBP. A name typed in full ("euro") gives its code. */
export function tidyCurrency(text: string): string {
  const t = text.trim();
  const byName = CURRENCIES.find(([, n]) => n.toLowerCase() === t.toLowerCase());
  return byName ? byName[0] : t.toUpperCase();
}
