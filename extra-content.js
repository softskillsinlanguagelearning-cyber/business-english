/* Extra content that is not in the Word document. It survives when course-data.js is rebuilt.
   WARMUPS[lesson] = revision of grammar from Holiday English.
   Question types: "choice" (read and pick) and "listen" (the app says `say`, the learner picks). The first option is the right one; the app shuffles them. */
window.WARMUPS = {
  1: {
    title: 'Warm-up: grammar from Holiday English',
    desc: 'a or an, ordinal numbers, big numbers',
    notes: [
      { head: 'a or an?', text: 'Choose by the SOUND, not the letter.', ex: ['a company · a university · a European client · a one-day trip', 'an office · an accountant · an hour · an MBA'] },
      { head: 'Ordinal numbers', text: '1st first · 2nd second · 3rd third · 5th fifth · 8th eighth · 9th ninth · 12th twelfth · 20th twentieth · 21st twenty-first · 40th fortieth', ex: ['3 May = the third of May / May the third', 'on the ground floor · on the first floor'] },
      { head: 'Big numbers', text: 'No -s on hundred, thousand, million after a number. British English says "and" after hundred. A comma separates thousands and a point shows decimals: the opposite of Czech!', ex: ['2,500 = two thousand five hundred', '365 = three hundred and sixty-five', '1.5 million = one point five million', 'fifTEEN (15) or FIFty (50)? Listen for the stress.'] },
    ],
    questions: [
      { type: 'choice', q: 'I work for ___ international glass company.', options: ['an', 'a'], explain: '"international" starts with a vowel sound.' },
      { type: 'choice', q: 'Jane is ___ very organised assistant.', options: ['a', 'an'], explain: 'Look at the next word: "very" starts with a consonant sound.' },
      { type: 'choice', q: 'Martin is ___ accountant.', options: ['an', 'a'], explain: '"accountant" starts with a vowel sound.' },
      { type: 'choice', q: "The meeting starts in half ___ hour.", options: ['an', 'a'], explain: 'The h in "hour" is silent, so it starts with a vowel sound.' },
      { type: 'choice', q: 'Klara has ___ university degree in economics.', options: ['a', 'an'], explain: '"university" starts with a /j/ sound, like "you".' },
      { type: 'choice', q: 'Bohemia Glass & Design is ___ European company.', options: ['a', 'an'], explain: '"European" starts with a /j/ sound, like "you".' },
      { type: 'choice', q: 'Tarzan has ___ MBA from Manchester.', options: ['an', 'a'], explain: 'We say the letter M as "em", so it starts with a vowel sound.' },
      { type: 'choice', q: 'Our showroom is on the 3rd floor. How do you say 3rd?', options: ['third', 'three', 'thirdth'] },
      { type: 'choice', q: 'This is my 1st visit to Innsbruck. How do you say 1st?', options: ['first', 'one', 'oneth'] },
      { type: 'choice', q: 'The trade fair starts on 12 May. How do you say the date?', options: ['the twelfth of May', 'the twelve of May', 'the twelveth of May'], explain: 'twelve → twelfth (ve changes to f).' },
      { type: 'choice', q: 'BGD celebrates its 40th birthday this year. How do you say 40th?', options: ['fortieth', 'fourtieth', 'fourteenth'], explain: 'forty has no u: forty → fortieth.' },
      { type: 'listen', say: 'The contract starts on the twenty-first of June.', q: 'When does the contract start?', options: ['21 June', '20 June', '23 June'] },
      { type: 'choice', q: 'We need 2,500 glasses. How do you say 2,500?', options: ['two thousand five hundred', 'two thousands five hundreds', 'twenty-five thousand'], explain: 'No -s on thousand and hundred after a number.' },
      { type: 'choice', q: 'A year has 365 days. How do you say it in British English?', options: ['three hundred and sixty-five', 'three hundreds sixty-five', 'three hundred sixty and five'] },
      { type: 'choice', q: 'Our turnover is €1.5 million. How do you say it?', options: ['one point five million euros', 'one comma five million euros', 'one and five millions euros'], explain: 'English uses a point for decimals.' },
      { type: 'listen', say: 'Alpine Grand Hotels needs sixty thousand glasses.', q: 'How many glasses?', options: ['60,000', '16,000', '6,000'] },
      { type: 'listen', say: 'We can give you a fifteen percent discount.', q: 'How big is the discount?', options: ['15%', '50%', '5%'], explain: 'fifTEEN has the stress at the end, FIFty at the start.' },
      { type: 'listen', say: 'Last year our turnover rose to four point two million euros.', q: 'What was the turnover?', options: ['€4.2 million', '€42 million', '€2.4 million'] },
    ],
  },
};
