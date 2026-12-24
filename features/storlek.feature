# language: sv
Egenskap: Stocken får den storlek man fyllt i
  Den nedladdade filen ska ha exakt den huvudomkrets som angetts på sidan,
  mätt i själva filen och inte i formeln som skapade den.

  Abstrakt Scenario: Kullstockens omkrets vid hattbandet stämmer med huvudmåttet
    Givet modellen "<modell>" med huvudomkrets <omkrets> cm och ovalförhållande <oval>
    När jag laddar ner STL-filen
    Så är ytterkonturens omkrets 5 mm över botten <omkrets> cm inom 0,1 mm

    Exempel:
      | modell | omkrets | oval |
      | rund   | 57      | 1.23 |
      | rund   | 52.5    | 1.15 |
      | platt  | 60      | 1.32 |
      | cloche | 55      | 1.23 |

  Scenario: Hål för ställ ändrar inte huvudmåttet
    Givet modellen "rund" med huvudomkrets 57 cm och ovalförhållande 1.23
    Och parametern "stand" är 25
    När jag laddar ner STL-filen
    Så är ytterkonturens omkrets 5 mm över botten 57 cm inom 0,1 mm

  Abstrakt Scenario: Brättestockens hål har huvudets omkrets, även när stocken delas
    Givet modellen "bratte" med huvudomkrets 58 cm och ovalförhållande 1.23
    Och parametern "parts" är <delar>
    När jag laddar ner STL-filen
    Så är hålets omkrets 5 mm över botten 58 cm inom 0,1 mm

    Exempel:
      | delar |
      | 1     |
      | 2     |
      | 4     |

  Scenario: Ovalförhållandet styr längd och bredd
    Givet modellen "platt" med huvudomkrets 57 cm och ovalförhållande 1.25
    När jag laddar ner STL-filen
    Så är stockens längd 1.25 gånger bredden
