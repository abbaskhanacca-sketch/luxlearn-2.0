/**
 * fetch_audio.js - Data Enrichment Script
 * 
 * Generates data.json from vocabulary data with audio URL candidates.
 * Audio URLs follow the lod.lu pattern: https://lod.lu/uploads/AAC/{word}{suffix}.m4a
 * 
 * Usage: node fetch_audio.js
 */

const fs = require('fs');
const path = require('path');

// Vocabulary data (from existing project)
const vocabulary = [
    // Chapter 1: Greetings & Basic Phrases
    { chapter: 1, luxembourgish: "jo", english: "yes" },
    { chapter: 1, luxembourgish: "nee", english: "no" },
    { chapter: 1, luxembourgish: "wannechgelift (wgl.)", english: "please" },
    { chapter: 1, luxembourgish: "merci", english: "thank you" },
    { chapter: 1, luxembourgish: "villmools merci", english: "thank you very much" },
    { chapter: 1, luxembourgish: "nee merci", english: "no thank you" },
    { chapter: 1, luxembourgish: "entschëllegt", english: "excuse me (form)" },
    { chapter: 1, luxembourgish: "wéi", english: "how" },
    { chapter: 1, luxembourgish: "wat", english: "what" },
    { chapter: 1, luxembourgish: "haut", english: "today" },
    { chapter: 1, luxembourgish: "Mëtteg", english: "midday / noon" },
    { chapter: 1, luxembourgish: "Nomëtteg", english: "afternoon" },
    { chapter: 1, luxembourgish: "Owend", english: "evening" },
    { chapter: 1, luxembourgish: "Nuecht", english: "night" },
    { chapter: 1, luxembourgish: "Bass du prett?", english: "Are you ready?" },
    { chapter: 1, luxembourgish: "Wéi geet et dir?", english: "How are you? (inf)" },
    { chapter: 1, luxembourgish: "Wéi geet et Iech?", english: "How are you? (form)" },
    { chapter: 1, luxembourgish: "Wéi geet et?", english: "How is it going?" },
    { chapter: 1, luxembourgish: "gutt", english: "well, good" },
    { chapter: 1, luxembourgish: "et geet", english: "I'm fine" },
    { chapter: 1, luxembourgish: "Mir geet et gutt", english: "I'm well, fine" },
    { chapter: 1, luxembourgish: "Mir geet et ganz gutt", english: "I'm very well" },
    { chapter: 1, luxembourgish: "Mir geet et wonnerbar", english: "I'm feeling wonderful" },
    { chapter: 1, luxembourgish: "tipptopp", english: "excellent" },
    { chapter: 1, luxembourgish: "Mir geet et net esou gutt", english: "I'm not so well" },
    { chapter: 1, luxembourgish: "An?", english: "And you? (inf)" },
    { chapter: 1, luxembourgish: "ech", english: "I" },
    { chapter: 1, luxembourgish: "du", english: "you (2. person sing)" },
    { chapter: 1, luxembourgish: "hien", english: "he" },
    { chapter: 1, luxembourgish: "hatt", english: "she" },
    { chapter: 1, luxembourgish: "mir", english: "we" },
    { chapter: 1, luxembourgish: "dir", english: "you (2. person plural)" },
    { chapter: 1, luxembourgish: "Dir", english: "you (form)" },
    { chapter: 1, luxembourgish: "si", english: "they" },
    { chapter: 1, luxembourgish: "heeschen", english: "to be called" },
    { chapter: 1, luxembourgish: "léieren", english: "to learn" },
    { chapter: 1, luxembourgish: "Moien", english: "Hello" },
    { chapter: 1, luxembourgish: "Salut", english: "Hello (inf)" },
    { chapter: 1, luxembourgish: "Bonjour", english: "Hello (form)" },
    { chapter: 1, luxembourgish: "gudde Moien", english: "Good morning" },
    { chapter: 1, luxembourgish: "gudde Mëtteg", english: "Good afternoon" },
    { chapter: 1, luxembourgish: "gudden Owend", english: "Good evening" },
    { chapter: 1, luxembourgish: "gutt Nuecht", english: "Good night" },
    { chapter: 1, luxembourgish: "Äddi", english: "bye (inf)" },
    { chapter: 1, luxembourgish: "Awar", english: "bye (form)" },
    { chapter: 1, luxembourgish: "bis muer", english: "until tomorrow" },
    { chapter: 1, luxembourgish: "bis dann", english: "until later" },
    { chapter: 1, luxembourgish: "bis geschwënn", english: "see you soon" },
    { chapter: 1, luxembourgish: "bis muer de Moien", english: "until tomorrow morning" },
    { chapter: 1, luxembourgish: "Jo, merci", english: "yes please" },
    { chapter: 1, luxembourgish: "Et deet mir leed.", english: "I'm sorry." },
    { chapter: 1, luxembourgish: "Wéi heescht Dir?", english: "What is your name?" },
    { chapter: 1, luxembourgish: "Ech heeschen ...", english: "I am called..." },
    { chapter: 1, luxembourgish: "Mäin Numm ass ...", english: "My name is..." },
    { chapter: 1, luxembourgish: "Wéi heeschs du?", english: "what is your name?" },
    { chapter: 1, luxembourgish: "an Dir?", english: "and you?" },
    { chapter: 1, luxembourgish: "Wat léiere(n) mir haut?", english: "What do we learn today?" },

    // Chapter 2: Countries, Family, Languages
    { chapter: 2, luxembourgish: "Däitschland", english: "Germany" },
    { chapter: 2, luxembourgish: "Belsch", english: "Belgium" },
    { chapter: 2, luxembourgish: "Frankräich", english: "France" },
    { chapter: 2, luxembourgish: "Brasilien", english: "Brazil" },
    { chapter: 2, luxembourgish: "Italien", english: "Italy" },
    { chapter: 2, luxembourgish: "Schottland", english: "Scotland" },
    { chapter: 2, luxembourgish: "Schweden", english: "Sweden" },
    { chapter: 2, luxembourgish: "Russland", english: "Russia" },
    { chapter: 2, luxembourgish: "Indien", english: "India" },
    { chapter: 2, luxembourgish: "England", english: "England" },
    { chapter: 2, luxembourgish: "d'Mamm", english: "the mother" },
    { chapter: 2, luxembourgish: "de Papp", english: "the father" },
    { chapter: 2, luxembourgish: "d'Fra", english: "the wife" },
    { chapter: 2, luxembourgish: "de Mann", english: "the husband" },
    { chapter: 2, luxembourgish: "d'Elteren", english: "the parents" },
    { chapter: 2, luxembourgish: "de Jong", english: "the son" },
    { chapter: 2, luxembourgish: "d'Duechter", english: "the daughter" },
    { chapter: 2, luxembourgish: "d'Kand, d'Kanner", english: "the child, the children" },
    { chapter: 2, luxembourgish: "d'Schwëster", english: "the sister" },
    { chapter: 2, luxembourgish: "de Brudder", english: "the brother" },
    { chapter: 2, luxembourgish: "d'Groussmamm / Boma", english: "the grandmother" },
    { chapter: 2, luxembourgish: "de Grousspapp / Bopa", english: "the grandfather" },
    { chapter: 2, luxembourgish: "d'Enkelkand", english: "the grandchild" },
    { chapter: 2, luxembourgish: "den Enkel", english: "the grandson" },
    { chapter: 2, luxembourgish: "d'Enkelin", english: "the granddaughter" },
    { chapter: 2, luxembourgish: "d'Tatta", english: "the aunt" },
    { chapter: 2, luxembourgish: "de Monni", english: "the uncle" },
    { chapter: 2, luxembourgish: "de Cousin", english: "the cousin (masc)" },
    { chapter: 2, luxembourgish: "d'Cousine", english: "the cousin (fem)" },
    { chapter: 2, luxembourgish: "d'Famill", english: "the family" },
    { chapter: 2, luxembourgish: "d'Familljememberen", english: "the family members" },
    { chapter: 2, luxembourgish: "eng Sprooch", english: "a language" },
    { chapter: 2, luxembourgish: "d'Sproochen", english: "the languages" },
    { chapter: 2, luxembourgish: "Englesch", english: "English" },
    { chapter: 2, luxembourgish: "Franséisch", english: "French" },
    { chapter: 2, luxembourgish: "Schweedesch", english: "Swedish" },
    { chapter: 2, luxembourgish: "Russesch", english: "Russian" },
    { chapter: 2, luxembourgish: "Däitsch", english: "German" },
    { chapter: 2, luxembourgish: "Italienesch", english: "Italian" },
    { chapter: 2, luxembourgish: "Flämesch", english: "Flemish" },
    { chapter: 2, luxembourgish: "Lëtzebuergesch", english: "Luxembourgish" },
    { chapter: 2, luxembourgish: "Portugisesch", english: "Portuguese" },
    { chapter: 2, luxembourgish: "Spuenesch", english: "Spanish" },
    { chapter: 2, luxembourgish: "Hindi", english: "Hindi" },
    { chapter: 2, luxembourgish: "Urdu", english: "Urdu" },
    { chapter: 2, luxembourgish: "Marathi", english: "Marathi" },
    { chapter: 2, luxembourgish: "net", english: "not" },
    { chapter: 2, luxembourgish: "méi", english: "more" },
    { chapter: 2, luxembourgish: "lues", english: "slowly" },
    { chapter: 2, luxembourgish: "méi lues", english: "more slowly" },
    { chapter: 2, luxembourgish: "keen", english: "no (as in any)" },
    { chapter: 2, luxembourgish: "e bëssen", english: "a little" },
    { chapter: 2, luxembourgish: "wunnen", english: "to live" },
    { chapter: 2, luxembourgish: "schwätzen", english: "to speak" },
    { chapter: 2, luxembourgish: "léieren", english: "to learn" },
    { chapter: 2, luxembourgish: "kommen", english: "to come" },
    { chapter: 2, luxembourgish: "widderhuelen", english: "to repeat" },
    { chapter: 2, luxembourgish: "kënnen", english: "to be able to" },
    { chapter: 2, luxembourgish: "Vu wou kënns du?", english: "Where do you come from?" },
    { chapter: 2, luxembourgish: "Ech kommen aus ...", english: "I come from ..." },
    { chapter: 2, luxembourgish: "Vu wou kommt Dir?", english: "Where do you come from?" },
    { chapter: 2, luxembourgish: "Ech kommen aus England", english: "I come from England" },
    { chapter: 2, luxembourgish: "Ech kommen aus Ungarn", english: "I come from Hungary" },
    { chapter: 2, luxembourgish: "Et freet mech", english: "Pleased to meet you" },
    { chapter: 2, luxembourgish: "Et freet mech och", english: "I am also pleased to meet you" },
    { chapter: 2, luxembourgish: "Et freet mech Iech kennen ze léieren", english: "It's a pleasure to get to know you" },
    { chapter: 2, luxembourgish: "ech och", english: "me too" },
    { chapter: 2, luxembourgish: "Mir geet et och gutt", english: "I am also well" },
    { chapter: 2, luxembourgish: "du och", english: "you too (inf)" },
    { chapter: 2, luxembourgish: "Dir och", english: "you too (form)" },
    { chapter: 2, luxembourgish: "awer elo", english: "but now" },
    { chapter: 2, luxembourgish: "Ech verstinn net", english: "I don't understand" },
    { chapter: 2, luxembourgish: "Ech wunnen zu Lëtzebuerg", english: "I live in Luxembourg" },
    { chapter: 2, luxembourgish: "Ech wunnen an der Stad", english: "I live in Luxembourg city itself" },
    { chapter: 2, luxembourgish: "Dat ass den Tom.", english: "This is Tom." },
    { chapter: 2, luxembourgish: "Kënnt Dir dat widderhuelen, wannechgelift?", english: "Can you repeat that please?" },
    { chapter: 2, luxembourgish: "Kanns du dat widderhuelen, wannechgelift?", english: "Can you repeat that please? (informal)" },
    { chapter: 2, luxembourgish: "Kënnt Dir méi lues schwätzen, wgl.?", english: "Can you more slowly speak, please?" },

    // Chapter 3: Numbers, Shopping, Days
    { chapter: 3, luxembourgish: "eent", english: "one" },
    { chapter: 3, luxembourgish: "zwee", english: "two" },
    { chapter: 3, luxembourgish: "dräi", english: "three" },
    { chapter: 3, luxembourgish: "véier", english: "four" },
    { chapter: 3, luxembourgish: "fënnef", english: "five" },
    { chapter: 3, luxembourgish: "sechs", english: "six" },
    { chapter: 3, luxembourgish: "siwen", english: "seven" },
    { chapter: 3, luxembourgish: "aacht", english: "eight" },
    { chapter: 3, luxembourgish: "néng", english: "nine" },
    { chapter: 3, luxembourgish: "zéng", english: "ten" },
    { chapter: 3, luxembourgish: "eelef", english: "eleven" },
    { chapter: 3, luxembourgish: "zwielef", english: "twelve" },
    { chapter: 3, luxembourgish: "dräizéng", english: "thirteen" },
    { chapter: 3, luxembourgish: "zwanzeg", english: "twenty" },
    { chapter: 3, luxembourgish: "eent-an-zwanzeg", english: "twenty-one" },
    { chapter: 3, luxembourgish: "dräisseg", english: "thirty" },
    { chapter: 3, luxembourgish: "honnert", english: "one hundred" },
    { chapter: 3, luxembourgish: "dausend", english: "one thousand" },
    { chapter: 3, luxembourgish: "de Portemonnaie", english: "the wallet" },
    { chapter: 3, luxembourgish: "d'Suen", english: "the money" },
    { chapter: 3, luxembourgish: "de Präis", english: "the price" },
    { chapter: 3, luxembourgish: "de Verkeefer", english: "the salesman" },
    { chapter: 3, luxembourgish: "d'Verkeeferin", english: "the saleswoman" },
    { chapter: 3, luxembourgish: "d'Keess", english: "the checkout" },
    { chapter: 3, luxembourgish: "den Akafswon", english: "the shopping cart" },
    { chapter: 3, luxembourgish: "d'Tut", english: "the bag" },
    { chapter: 3, luxembourgish: "de Bong", english: "the receipt" },
    { chapter: 3, luxembourgish: "de Client", english: "the client (m)" },
    { chapter: 3, luxembourgish: "d'Clientin", english: "the client (f)" },
    { chapter: 3, luxembourgish: "bëlleg", english: "cheap" },
    { chapter: 3, luxembourgish: "deier", english: "expensive" },
    { chapter: 3, luxembourgish: "Méindeg", english: "Monday" },
    { chapter: 3, luxembourgish: "Dënschdeg", english: "Tuesday" },
    { chapter: 3, luxembourgish: "Mëttwoch", english: "Wednesday" },
    { chapter: 3, luxembourgish: "Donneschdeg", english: "Thursday" },
    { chapter: 3, luxembourgish: "Freideg", english: "Friday" },
    { chapter: 3, luxembourgish: "Samschdeg", english: "Saturday" },
    { chapter: 3, luxembourgish: "Sonndeg", english: "Sunday" },
    { chapter: 3, luxembourgish: "de Weekend", english: "the weekend" },
    { chapter: 3, luxembourgish: "haut", english: "today" },
    { chapter: 3, luxembourgish: "gëschter", english: "yesterday" },
    { chapter: 3, luxembourgish: "muer", english: "tomorrow" },
    { chapter: 3, luxembourgish: "virgëschter", english: "day before yesterday" },
    { chapter: 3, luxembourgish: "iwwermuer", english: "day after tomorrow" },
    { chapter: 3, luxembourgish: "Wéi vill kascht dat?", english: "How much does that cost?" },
    { chapter: 3, luxembourgish: "Wat kascht dat?", english: "What does that cost?" },
    { chapter: 3, luxembourgish: "Dat kascht ...", english: "That costs ..." },
    { chapter: 3, luxembourgish: "Ech hätt gär ...", english: "I would like ..." },
    { chapter: 3, luxembourgish: "Dat ass deier / bëlleg.", english: "That is expensive / cheap." },
    { chapter: 3, luxembourgish: "Schéine Weekend!", english: "Have a nice weekend!" },
    { chapter: 3, luxembourgish: "gläichfalls / merci, och esou", english: "likewise / thanks, you too" },
    { chapter: 3, luxembourgish: "bis", english: "until / see you" },
    { chapter: 3, luxembourgish: "hunn", english: "to have" },
    { chapter: 3, luxembourgish: "goen", english: "to go" },
    { chapter: 3, luxembourgish: "akafen", english: "to shop" },
    { chapter: 3, luxembourgish: "null", english: "zero" },
    { chapter: 3, luxembourgish: "Dat mécht 30 Cent.", english: "That makes 30 cents." },
    { chapter: 3, luxembourgish: "Ech hu keen Honger.", english: "I'm not hungry." },
    { chapter: 3, luxembourgish: "Ech hu keng Zäit.", english: "I don't have time." },
    { chapter: 3, luxembourgish: "Ech sinn net midd.", english: "I am not tired." },
    { chapter: 3, luxembourgish: "Ech heeschen net Peter.", english: "My name is not Peter." },

    // Chapter 4: Months, Time, Age
    { chapter: 4, luxembourgish: "de Januar", english: "January" },
    { chapter: 4, luxembourgish: "de Februar", english: "February" },
    { chapter: 4, luxembourgish: "de Mäerz", english: "March" },
    { chapter: 4, luxembourgish: "den Abrëll", english: "April" },
    { chapter: 4, luxembourgish: "de Mee", english: "May" },
    { chapter: 4, luxembourgish: "de Juni", english: "June" },
    { chapter: 4, luxembourgish: "de Juli", english: "July" },
    { chapter: 4, luxembourgish: "den August", english: "August" },
    { chapter: 4, luxembourgish: "de September", english: "September" },
    { chapter: 4, luxembourgish: "den Oktober", english: "October" },
    { chapter: 4, luxembourgish: "den November", english: "November" },
    { chapter: 4, luxembourgish: "den Dezember", english: "December" },
    { chapter: 4, luxembourgish: "de Gebuertsdag", english: "the birthday" },
    { chapter: 4, luxembourgish: "d'Joer", english: "the year" },
    { chapter: 4, luxembourgish: "d'Auer", english: "the clock / hour" },
    { chapter: 4, luxembourgish: "d'Minutt", english: "the minute" },
    { chapter: 4, luxembourgish: "d'Sekonn", english: "the second" },
    { chapter: 4, luxembourgish: "de Moien", english: "the morning" },
    { chapter: 4, luxembourgish: "de Mëtteg", english: "the midday" },
    { chapter: 4, luxembourgish: "den Nomëtteg", english: "the afternoon" },
    { chapter: 4, luxembourgish: "den Owend", english: "the evening" },
    { chapter: 4, luxembourgish: "d'Nuecht", english: "the night" },
    { chapter: 4, luxembourgish: "moies", english: "in the morning(s)" },
    { chapter: 4, luxembourgish: "mëttes", english: "at noon / midday(s)" },
    { chapter: 4, luxembourgish: "nomëttes", english: "in the afternoon(s)" },
    { chapter: 4, luxembourgish: "owends", english: "in the evening(s)" },
    { chapter: 4, luxembourgish: "nuets", english: "at night(s)" },
    { chapter: 4, luxembourgish: "haut", english: "today" },
    { chapter: 4, luxembourgish: "gëschter", english: "yesterday" },
    { chapter: 4, luxembourgish: "muer", english: "tomorrow" },
    { chapter: 4, luxembourgish: "virgëschter", english: "day before yesterday" },
    { chapter: 4, luxembourgish: "iwwermuer", english: "day after tomorrow" },
    { chapter: 4, luxembourgish: "geschwënn", english: "soon" },
    { chapter: 4, luxembourgish: "spéit", english: "late" },
    { chapter: 4, luxembourgish: "fréi", english: "early" },
    { chapter: 4, luxembourgish: "al", english: "old" },
    { chapter: 4, luxembourgish: "jonk", english: "young" },
    { chapter: 4, luxembourgish: "nei", english: "new" },
    { chapter: 4, luxembourgish: "alles Guddes", english: "all the best" },
    { chapter: 4, luxembourgish: "Wéi al bass du?", english: "How old are you?" },
    { chapter: 4, luxembourgish: "Ech sinn ... Joer al.", english: "I am ... years old." },
    { chapter: 4, luxembourgish: "Wéini hues du Gebuertsdag?", english: "When is your birthday?" },
    { chapter: 4, luxembourgish: "Wéini hutt Dir Gebuertsdag?", english: "When is your birthday? (form)" },
    { chapter: 4, luxembourgish: "Ech hunn den ... Gebuertsdag.", english: "My birthday is the ..." },
    { chapter: 4, luxembourgish: "Wéi vill Auer ass et?", english: "What time is it?" },
    { chapter: 4, luxembourgish: "Et ass ...", english: "It is ..." },
    { chapter: 4, luxembourgish: "Auer", english: "O'clock" },
    { chapter: 4, luxembourgish: "Véierel op", english: "quarter past" },
    { chapter: 4, luxembourgish: "Hallef", english: "half (past)" },
    { chapter: 4, luxembourgish: "Véierel vir", english: "quarter to" },
    { chapter: 4, luxembourgish: "Et ass punkt 12.", english: "It is exactly 12." },
    { chapter: 4, luxembourgish: "Et ass 12 Auer.", english: "It is 12:00." },
    { chapter: 4, luxembourgish: "Mëtteg", english: "midday" },
    { chapter: 4, luxembourgish: "Mëtternuecht", english: "midnight" },
    { chapter: 4, luxembourgish: "Kënnt Dir mir vläicht soen, wéi vill Auer et ass, wgl?", english: "Can you tell me what time it is, please?" },
    { chapter: 4, luxembourgish: "Pardon, wësst Dir wéi vill Auer et ass, wgl?", english: "Excuse me, do you know what time it is, please?" },
    { chapter: 4, luxembourgish: "Moies fréi", english: "Early morning" },
    { chapter: 4, luxembourgish: "Spéit am Owend", english: "Late in the evening" },
    { chapter: 4, luxembourgish: "Hues du Kanner?", english: "Do you have children?" },
    { chapter: 4, luxembourgish: "Wéi al ass hien / hatt?", english: "How old is he / she?" },
    { chapter: 4, luxembourgish: "Hien / Hatt ass 1 Joer al.", english: "He / She is 1 year old." },
    { chapter: 4, luxembourgish: "den éischten", english: "the first" },
    { chapter: 4, luxembourgish: "den zweeten", english: "the second" },
    { chapter: 4, luxembourgish: "den drëtten", english: "the third" },
    { chapter: 4, luxembourgish: "de véierten", english: "the fourth" },
    { chapter: 4, luxembourgish: "Ech hunn den éischten Abrëll Gebuertsdag.", english: "My birthday is the first of April." },
    { chapter: 4, luxembourgish: "mech / mir", english: "me (acc) / to me (dat)" },
    { chapter: 4, luxembourgish: "dech / dir", english: "you (acc) / to you (dat)" },
    { chapter: 4, luxembourgish: "hien / him", english: "him (acc) / to him (dat)" },
    { chapter: 4, luxembourgish: "hatt / him", english: "her (acc) / to her (dat)" },
    { chapter: 4, luxembourgish: "ons / ons", english: "us (acc) / to us (dat)" },
    { chapter: 4, luxembourgish: "iech / iech", english: "you (acc pl/form) / to you (dat pl/form)" },
    { chapter: 4, luxembourgish: "si / hinnen", english: "them (acc) / to them (dat)" },

    // Chapter 5: Weather, Professions
    { chapter: 5, luxembourgish: "d'Handysnummer", english: "the mobile number" },
    { chapter: 5, luxembourgish: "d'Telefonsnummer", english: "the telephone number" },
    { chapter: 5, luxembourgish: "Wat ass deng Handysnummer?", english: "What is your mobile number? (inf)" },
    { chapter: 5, luxembourgish: "Wat ass Är Telefonsnummer?", english: "What is your phone number? (form)" },
    { chapter: 5, luxembourgish: "Meng Nummer ass ...", english: "My number is ..." },
    { chapter: 5, luxembourgish: "d'Sonn / sonneg", english: "the sun / sunny" },
    { chapter: 5, luxembourgish: "de Reen / reeneresch", english: "the rain / rainy" },
    { chapter: 5, luxembourgish: "d'Wollek / wollekeg", english: "the cloud / cloudy" },
    { chapter: 5, luxembourgish: "de Wand / lëfteg", english: "the wind / windy" },
    { chapter: 5, luxembourgish: "den Niwwel / niwwelëg", english: "the fog / foggy" },
    { chapter: 5, luxembourgish: "de Schnéi / schneiegy", english: "the snow / snowy" },
    { chapter: 5, luxembourgish: "d'Donnerwieder", english: "the thunderstorm" },
    { chapter: 5, luxembourgish: "d'Hëtzt / waarm / andecht waarm", english: "the heat / warm / very warm" },
    { chapter: 5, luxembourgish: "d'Keelt / kal", english: "the cold / cold" },
    { chapter: 5, luxembourgish: "d'Fréijoer", english: "the spring" },
    { chapter: 5, luxembourgish: "de Summer", english: "the summer" },
    { chapter: 5, luxembourgish: "den Hierscht", english: "the autumn" },
    { chapter: 5, luxembourgish: "de Wanter", english: "the winter" },
    { chapter: 5, luxembourgish: "Wéi ass d'Wieder haut?", english: "How is the weather today?" },
    { chapter: 5, luxembourgish: "Et ass schéin.", english: "It is nice / beautiful." },
    { chapter: 5, luxembourgish: "Et ass ellen.", english: "It is ugly / horrible." },
    { chapter: 5, luxembourgish: "Et reent.", english: "It is raining." },
    { chapter: 5, luxembourgish: "Et schneit.", english: "It is snowing." },
    { chapter: 5, luxembourgish: "D'Sonn schéngt.", english: "The sun is shining." },
    { chapter: 5, luxembourgish: "Wat sinn d'Temperaturen?", english: "What are the temperatures?" },
    { chapter: 5, luxembourgish: "Et si(nn) 20 Grad.", english: "It is 20 degrees." },
    { chapter: 5, luxembourgish: "den Apdikter / d'Apdiktesch", english: "the pharmacist" },
    { chapter: 5, luxembourgish: "den Architekt / d'Architektin", english: "the architect" },
    { chapter: 5, luxembourgish: "den Artist / d'Artistin", english: "the artist" },
    { chapter: 5, luxembourgish: "de Bäcker / d'Bäckesch", english: "the baker" },
    { chapter: 5, luxembourgish: "de Bankemployé / d'Bankemployée", english: "the bank clerk" },
    { chapter: 5, luxembourgish: "de Bauer / d'Bäuerin", english: "the farmer" },
    { chapter: 5, luxembourgish: "de Buschauffer / d'Buschauffesse", english: "the bus driver" },
    { chapter: 5, luxembourgish: "den Dokter / d'Doktesch", english: "the doctor" },
    { chapter: 5, luxembourgish: "den Elektriker / d'Elektrikerin", english: "the electrician" },
    { chapter: 5, luxembourgish: "de Gärtner / d'Gärtnerin", english: "the gardener" },
    { chapter: 5, luxembourgish: "den Informatiker / d'Informatikerin", english: "the computer scientist" },
    { chapter: 5, luxembourgish: "de Journalist / d'Journalistin", english: "the journalist" },
    { chapter: 5, luxembourgish: "de Kach / d'Kächin", english: "the cook / chef" },
    { chapter: 5, luxembourgish: "de Kellner / d'Kellnerin", english: "the waiter / waitress" },
    { chapter: 5, luxembourgish: "de Coiffer / d'Coiffeuse", english: "the hairdresser" },
    { chapter: 5, luxembourgish: "de Mecanicien / d'Mecanicienne", english: "the mechanic" },
    { chapter: 5, luxembourgish: "de Metzler / d'Metzlesch", english: "the butcher" },
    { chapter: 5, luxembourgish: "de Museker / d'Musekerin", english: "the musician" },
    { chapter: 5, luxembourgish: "de Pilot / d'Pilotin", english: "the pilot" },
    { chapter: 5, luxembourgish: "de Polizist / d'Polizistin", english: "the police officer" },
    { chapter: 5, luxembourgish: "de Professer / d'Professesch", english: "the professor" },
    { chapter: 5, luxembourgish: "de Schauspiller / d'Schauspillerin", english: "the actor / actress" },
    { chapter: 5, luxembourgish: "de Sekretär / d'Sekretärin", english: "the secretary" },
    { chapter: 5, luxembourgish: "de Verkeefer / d'Verkeeferin", english: "the sales assistant" },
    { chapter: 5, luxembourgish: "den Zänndokter / d'Zänndoktesch", english: "the dentist" },
    { chapter: 5, luxembourgish: "Wat maacht Dir vu Beruff?", english: "What do you do for a living? (form)" },
    { chapter: 5, luxembourgish: "Wat bass du vu Beruff?", english: "What do you do for a living? (inf)" },
    { chapter: 5, luxembourgish: "Ech si(nn) ...", english: "I am ..." },
    { chapter: 5, luxembourgish: "Wou schafft Dir?", english: "Where do you work? (form)" },
    { chapter: 5, luxembourgish: "Wou schaffs du?", english: "Where do you work? (inf)" },
    { chapter: 5, luxembourgish: "Ech schaffen ...", english: "I work ..." },
    { chapter: 5, luxembourgish: "an enger Bank", english: "in a bank" },
    { chapter: 5, luxembourgish: "an engem Spidol", english: "in a hospital" },
    { chapter: 5, luxembourgish: "an engem Buttek", english: "in a shop" },
    { chapter: 5, luxembourgish: "an engem Restaurant", english: "in a restaurant" },
    { chapter: 5, luxembourgish: "an enger Schoul", english: "in a school" },
    { chapter: 5, luxembourgish: "an enger Garage", english: "in a garage" },
    { chapter: 5, luxembourgish: "op der Gemeng", english: "at the town hall" },
    { chapter: 5, luxembourgish: "op der Post", english: "at the post office" },
    { chapter: 5, luxembourgish: "bei der Police", english: "at the police" },
    { chapter: 5, luxembourgish: "doheem", english: "at home" },
    { chapter: 5, luxembourgish: "Ech si(nn) Hausfra / Hausmann.", english: "I am a housewife / househusband." },
    { chapter: 5, luxembourgish: "Ech si(nn) Student / Studentin.", english: "I am a student." },
    { chapter: 5, luxembourgish: "Ech si(nn) pensionéiert.", english: "I am retired." },
    { chapter: 5, luxembourgish: "Ech sichen eng Aarbecht.", english: "I am looking for a job." },
    { chapter: 5, luxembourgish: "schaffen", english: "to work" },
    { chapter: 5, luxembourgish: "ruffen", english: "to call" },
    { chapter: 5, luxembourgish: "schécken", english: "to send" },
    { chapter: 5, luxembourgish: "ënnerwee sinn", english: "to be on the way" },
    { chapter: 5, luxembourgish: "de Wand", english: "the wind" },
    { chapter: 5, luxembourgish: "d'Wollek", english: "the cloud" },

    // Chapter 6: Transportation, Daily Routines
    { chapter: 6, luxembourgish: "den Auto", english: "the car" },
    { chapter: 6, luxembourgish: "de Bus", english: "the bus" },
    { chapter: 6, luxembourgish: "den Zuch", english: "the train" },
    { chapter: 6, luxembourgish: "de Vëlo", english: "the bicycle" },
    { chapter: 6, luxembourgish: "zu Fouss", english: "on foot" },
    { chapter: 6, luxembourgish: "d'Aarbecht", english: "the work" },
    { chapter: 6, luxembourgish: "d'Schoul", english: "the school" },
    { chapter: 6, luxembourgish: "fueren", english: "to drive / to go (by vehicle)" },
    { chapter: 6, luxembourgish: "goen", english: "to go (on foot)" },
    { chapter: 6, luxembourgish: "huelen", english: "to take" },
    { chapter: 6, luxembourgish: "opstoen", english: "to get up" },
    { chapter: 6, luxembourgish: "sech duschen", english: "to take a shower" },
    { chapter: 6, luxembourgish: "sech undoen", english: "to get dressed" },
    { chapter: 6, luxembourgish: "Kaffi drénken", english: "to have breakfast" },
    { chapter: 6, luxembourgish: "Zänn wäschen", english: "to brush teeth" },
    { chapter: 6, luxembourgish: "schaffen goen", english: "to go to work" },
    { chapter: 6, luxembourgish: "heem goen", english: "to go home" },
    { chapter: 6, luxembourgish: "akafen", english: "to shop" },
    { chapter: 6, luxembourgish: "kachen", english: "to cook" },
    { chapter: 6, luxembourgish: "schlofen", english: "to sleep" },
    { chapter: 6, luxembourgish: "opraumen", english: "to tidy up" },
    { chapter: 6, luxembourgish: "ëmmer", english: "always" },
    { chapter: 6, luxembourgish: "dacks / oft", english: "often" },
    { chapter: 6, luxembourgish: "heiansdo", english: "sometimes" },
    { chapter: 6, luxembourgish: "selten", english: "rarily" },
    { chapter: 6, luxembourgish: "ni", english: "never" },
    { chapter: 6, luxembourgish: "all Dag", english: "every day" },
    { chapter: 6, luxembourgish: "moies", english: "in the morning" },
    { chapter: 6, luxembourgish: "mëttes", english: "at noon" },
    { chapter: 6, luxembourgish: "owends", english: "in the evening" },
    { chapter: 6, luxembourgish: "Wéi kënns du op d'Schaff?", english: "How do you get to work?" },
    { chapter: 6, luxembourgish: "Ech komme mam Bus.", english: "I come by bus." },
    { chapter: 6, luxembourgish: "Ech komme mam Zuch.", english: "I come by train." },
    { chapter: 6, luxembourgish: "Ech komme mam Auto.", english: "I come by car." },
    { chapter: 6, luxembourgish: "Ech kommen zu Fouss.", english: "I come on foot." },
    { chapter: 6, luxembourgish: "Ech stinn um 7 Auer op.", english: "I get up at 7 o'clock." },

    // Chapter 7: Hobbies, Frequency
    { chapter: 7, luxembourgish: "moies", english: "in the morning(s)" },
    { chapter: 7, luxembourgish: "mëttes", english: "at noon / midday(s)" },
    { chapter: 7, luxembourgish: "nomëttes", english: "in the afternoon(s)" },
    { chapter: 7, luxembourgish: "owends", english: "in the evening(s)" },
    { chapter: 7, luxembourgish: "nuets", english: "at night(s)" },
    { chapter: 7, luxembourgish: "ëmmer", english: "always" },
    { chapter: 7, luxembourgish: "dacks / oft", english: "often" },
    { chapter: 7, luxembourgish: "heiansdo", english: "sometimes" },
    { chapter: 7, luxembourgish: "selten", english: "rarely" },
    { chapter: 7, luxembourgish: "ni", english: "never" },
    { chapter: 7, luxembourgish: "all Dag", english: "every day" },
    { chapter: 7, luxembourgish: "de Weekend", english: "the weekend" },
    { chapter: 7, luxembourgish: "de Fussball", english: "the football" },
    { chapter: 7, luxembourgish: "den Tennis", english: "the tennis" },
    { chapter: 7, luxembourgish: "de Basket", english: "the basketball" },
    { chapter: 7, luxembourgish: "de Kino", english: "the cinema" },
    { chapter: 7, luxembourgish: "de Restaurant", english: "the restaurant" },
    { chapter: 7, luxembourgish: "de Musée", english: "the museum" },
    { chapter: 7, luxembourgish: "den Theater", english: "the theatre" },
    { chapter: 7, luxembourgish: "d'Schwämm", english: "the swimming pool" },
    { chapter: 7, luxembourgish: "liesen", english: "to read" },
    { chapter: 7, luxembourgish: "kachen", english: "to cook" },
    { chapter: 7, luxembourgish: "schwammen", english: "to swim" },
    { chapter: 7, luxembourgish: "danzen", english: "to dance" },
    { chapter: 7, luxembourgish: "lafen", english: "to run" },
    { chapter: 7, luxembourgish: "molen", english: "to paint" },
    { chapter: 7, luxembourgish: "reesen", english: "to travel" },
    { chapter: 7, luxembourgish: "spadséieren", english: "to walk / stroll" },
    { chapter: 7, luxembourgish: "Vëlo fueren", english: "to cycle" },
    { chapter: 7, luxembourgish: "Wat méchs du gären?", english: "What do you like to do?" },
    { chapter: 7, luxembourgish: "Ech liese gären.", english: "I like to read." },
    { chapter: 7, luxembourgish: "Ech lafe gären.", english: "I like to run." },
    { chapter: 7, luxembourgish: "Ech reese gären.", english: "I like to travel." },
    { chapter: 7, luxembourgish: "Ech kache gären.", english: "I like to cook." },
    { chapter: 7, luxembourgish: "Ech spille gären Tennis.", english: "I like to play tennis." },
    { chapter: 7, luxembourgish: "Ech gi gären an de Kino.", english: "I like to go to the cinema." },
    { chapter: 7, luxembourgish: "Ech gi gären an de Restaurant.", english: "I like to go to the restaurant." },
    { chapter: 7, luxembourgish: "Ech fueren net gäre Vëlo.", english: "I don't like to cycle." },
    { chapter: 7, luxembourgish: "Ech schwammen net gären.", english: "I don't like to swim." },
    { chapter: 7, luxembourgish: "Wéi oft gees du an de Kino?", english: "How often do you go to the cinema?" },
    { chapter: 7, luxembourgish: "Ech ginn ni an de Kino.", english: "I never go to the cinema." },
    { chapter: 7, luxembourgish: "Wéini liers du Lëtzebuergesch?", english: "When do you learn Luxembourgish?" },
    { chapter: 7, luxembourgish: "Ech liere lëtzebuergesch am Nomëtteg.", english: "I learn Luxembourgish in the afternoon." },

    // Chapter 8: Food & Drinks
    { chapter: 8, luxembourgish: "d'Gromper / d'Gromperen", english: "the potato / the potatoes" },
    { chapter: 8, luxembourgish: "d'Geméis", english: "the vegetables" },
    { chapter: 8, luxembourgish: "d'Uebst", english: "the fruit" },
    { chapter: 8, luxembourgish: "d'Zopp", english: "the soup" },
    { chapter: 8, luxembourgish: "d'Zalot", english: "the salad" },
    { chapter: 8, luxembourgish: "d'Fleesch", english: "the meat" },
    { chapter: 8, luxembourgish: "de Fësch", english: "the fish" },
    { chapter: 8, luxembourgish: "d'Brout", english: "the bread" },
    { chapter: 8, luxembourgish: "de Kéis", english: "the cheese" },
    { chapter: 8, luxembourgish: "d'Ee / d'Eeër", english: "the egg / the eggs" },
    { chapter: 8, luxembourgish: "de Kuch", english: "the cake" },
    { chapter: 8, luxembourgish: "d'Mëllech", english: "the milk" },
    { chapter: 8, luxembourgish: "d'Waasser", english: "the water" },
    { chapter: 8, luxembourgish: "de Jus", english: "the juice" },
    { chapter: 8, luxembourgish: "de Kaffi", english: "the coffee" },
    { chapter: 8, luxembourgish: "den Téi", english: "the tea" },
    { chapter: 8, luxembourgish: "de Wäin", english: "the wine" },
    { chapter: 8, luxembourgish: "d'Bier", english: "the beer" },
    { chapter: 8, luxembourgish: "de Cola", english: "the cola" },
    { chapter: 8, luxembourgish: "d'Limonad", english: "the lemonade" },
    { chapter: 8, luxembourgish: "d'Fläsch", english: "the bottle" },
    { chapter: 8, luxembourgish: "d'Glas", english: "the glass" },
    { chapter: 8, luxembourgish: "d'Dous", english: "the can" },
    { chapter: 8, luxembourgish: "d'Taass", english: "the cup" },
    { chapter: 8, luxembourgish: "d'Stéck", english: "the piece" },
    { chapter: 8, luxembourgish: "d'Tranche", english: "the slice" },
    { chapter: 8, luxembourgish: "de Pak", english: "the packet" },
    { chapter: 8, luxembourgish: "d'Kilo", english: "the kilo" },
    { chapter: 8, luxembourgish: "de Liter", english: "the liter" },
    { chapter: 8, luxembourgish: "wëllen", english: "to want" },
    { chapter: 8, luxembourgish: "sollen", english: "should" },
    { chapter: 8, luxembourgish: "iessen", english: "to eat" },
    { chapter: 8, luxembourgish: "drénken", english: "to drink" },
    { chapter: 8, luxembourgish: "Goen mir eppes drénken?", english: "Shall we go for a drink?" },
    { chapter: 8, luxembourgish: "Jo, gär.", english: "Yes, with pleasure." },
    { chapter: 8, luxembourgish: "Wat drénks du?", english: "What are you drinking? (inf)" },
    { chapter: 8, luxembourgish: "Wat drénkt Dir?", english: "What are you drinking? (form)" },
    { chapter: 8, luxembourgish: "Ech drénken e Cola.", english: "I am drinking a cola." },
    { chapter: 8, luxembourgish: "Ech hätt gär e Waasser, wgl.", english: "I would like a water, please." },
    { chapter: 8, luxembourgish: "Schmaacht et?", english: "Does it taste good?" },
    { chapter: 8, luxembourgish: "Jo, et schmaacht gutt.", english: "Yes, it tastes good." },
    { chapter: 8, luxembourgish: "Gudden Appetit!", english: "Bon appétit / Enjoy your meal!" },
    { chapter: 8, luxembourgish: "Zum Wuel! / Prost!", english: "Cheers!" },
    { chapter: 8, luxembourgish: "d'Rechnung wgl.", english: "the bill please." },
    { chapter: 8, luxembourgish: "Gromperkichelcher", english: "potato pancakes" },
    { chapter: 8, luxembourgish: "gebakene Fësch", english: "fried fish" },
    { chapter: 8, luxembourgish: "Eisekuchen / Eisekuch", english: "waffles / waffle" },
    { chapter: 8, luxembourgish: "Verwurelter", english: "scrambled eggs" },
    { chapter: 8, luxembourgish: "Wat ësst du gär?", english: "What do you like to eat?" },
    { chapter: 8, luxembourgish: "Ech iesse gär Pizza.", english: "I like to eat pizza." }
];

// Chapter names for display
const chapterNames = {
    1: "Greetings & Basic Phrases",
    2: "Countries, Family, Languages",
    3: "Numbers, Shopping, Days",
    4: "Months, Time, Age",
    5: "Weather, Professions",
    6: "Transportation, Daily Routines",
    7: "Hobbies, Frequency",
    8: "Food & Drinks"
};

// Common articles to skip when extracting main word
const ARTICLES = ['de', 'den', 'dem', 'der', 'eng', 'engem', 'enger', 'een', 'e', 'an', 'am', 'keng', 'keen'];

/**
 * Normalize text for audio URL construction
 */
function normalizeText(word) {
    return word
        .toLowerCase()
        .replace(/ë/g, 'e')
        .replace(/é/g, 'e')
        .replace(/è/g, 'e')
        .replace(/ê/g, 'e')
        .replace(/ä/g, 'a')
        .replace(/à/g, 'a')
        .replace(/â/g, 'a')
        .replace(/ü/g, 'u')
        .replace(/ù/g, 'u')
        .replace(/û/g, 'u')
        .replace(/ö/g, 'o')
        .replace(/ô/g, 'o')
        .replace(/î/g, 'i')
        .replace(/ï/g, 'i')
        .replace(/ç/g, 'c')
        .replace(/[''\u2019]/g, '')
        .replace(/[^a-z]/g, '');
}

/**
 * Extract main word from a phrase
 */
function extractMainWord(phrase) {
    const words = phrase.split(/[\s,\/\(\)\?\!\.]+/).filter(w => w.length > 0);

    if (words.length === 0) return '';

    const firstWord = words[0];
    const firstWordLower = firstWord.toLowerCase().replace(/[\u2019\u0027]/g, "'");

    // Check for d' prefix
    if (firstWordLower.startsWith("d'")) {
        const withoutPrefix = firstWord.substring(2);
        if (withoutPrefix.length > 0) return withoutPrefix;
    }

    if (words.length === 1) return words[0];

    // Check if first word is an article
    for (const article of ARTICLES) {
        if (firstWordLower === article && words.length > 1) {
            const secondWord = words[1];
            const secondLower = secondWord.toLowerCase().replace(/[\u2019\u0027]/g, "'");
            if (secondLower.startsWith("d'")) {
                return secondWord.substring(2) || secondWord;
            }
            return secondWord;
        }
    }

    return firstWord;
}

/**
 * Generate audio URL candidates for a word
 */
function generateAudioUrls(phrase) {
    const candidates = [];
    const mainWord = extractMainWord(phrase);
    const normalized = normalizeText(mainWord);

    if (normalized && normalized.length > 1) {
        // Try suffixes 1, 2, 3
        for (let i = 1; i <= 3; i++) {
            candidates.push({
                m4a: `https://lod.lu/uploads/AAC/${normalized}${i}.m4a`,
                ogg: `https://lod.lu/uploads/OGG/${normalized}${i}.ogg`
            });
        }
    }

    return candidates;
}

// Generate data.json
const data = {
    chapters: Object.entries(chapterNames).map(([id, name]) => ({
        id: parseInt(id),
        name,
        cardCount: vocabulary.filter(v => v.chapter === parseInt(id)).length
    })),
    vocabulary: vocabulary.map((item, index) => ({
        id: index + 1,
        chapter: item.chapter,
        luxembourgish: item.luxembourgish,
        english: item.english,
        audioUrls: generateAudioUrls(item.luxembourgish)
    }))
};

// Write to file
const outputPath = path.join(__dirname, 'src', 'data', 'data.json');
fs.writeFileSync(outputPath, JSON.stringify(data, null, 2));

console.log(`✅ Generated data.json with ${data.vocabulary.length} vocabulary items`);
console.log(`   Chapters: ${data.chapters.map(c => c.name).join(', ')}`);
