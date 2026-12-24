# language: sv
Egenskap: Urgröpt botten sparar material
  Kullstockarna kan gröpas ur underifrån. Urholkningen ska gå att skriva ut
  utan stöd, lämna det gods man ställt in och inte ändra hattens mått.

  Abstrakt Scenario: En urgröpt stock är tät, står plant och behöver inget stöd
    Givet modellen "<modell>" med huvudomkrets <omkrets> cm och ovalförhållande <oval>
    Och parametern "wall" är <gods>
    Och parametern "stand" är <ställ>
    När jag laddar ner STL-filen
    Så är varje del en tät kropp med positiv volym
    Och varje del står plant på z = 0

    Exempel:
      | modell | omkrets | oval | gods | ställ |
      | rund   | 57      | 1.23 | 8    | 0     |
      | platt  | 57      | 1.23 | 8    | 0     |
      | cloche | 57      | 1.23 | 8    | 0     |
      | rund   | 57      | 1.23 | 8    | 25    |
      | platt  | 66      | 1.4  | 3    | 40    |
      | cloche | 48      | 1.05 | 30   | 0     |

  Abstrakt Scenario: Godset runt urholkningen har den tjocklek man ställt in
    Givet modellen "<modell>" med huvudomkrets 57 cm och ovalförhållande <oval>
    Och parametern "wall" är <gods>
    När jag laddar ner STL-filen
    Så är godset runt urholkningen som tunnast <gods> mm med högst 2 % avvikelse

    Exempel:
      | modell | oval | gods |
      | rund   | 1.23 | 8    |
      | platt  | 1.23 | 5    |
      | cloche | 1.4  | 15   |

  Abstrakt Scenario: Urgröpningen sparar material
    Givet modellen "<modell>" med huvudomkrets 57 cm och ovalförhållande 1.23
    Och parametern "wall" är 8
    När jag laddar ner STL-filen
    Så är volymen högst <andel> % av den massiva stockens

    Exempel:
      | modell | andel |
      | rund   | 55    |
      | platt  | 80    |
      | cloche | 45    |

  Scenario: Urgröpningen ändrar inte huvudmåttet
    Givet modellen "rund" med huvudomkrets 57 cm och ovalförhållande 1.23
    Och parametern "wall" är 8
    När jag laddar ner STL-filen
    Så är ytterkonturens omkrets 5 mm över botten 57 cm inom 0,1 mm

  Scenario: Hålet för ställ blir en hylsa i urholkningens tak
    Givet modellen "rund" med huvudomkrets 57 cm och ovalförhållande 1.23
    Och parametern "wall" är 8
    Och parametern "stand" är 25
    När jag laddar ner STL-filen
    Så är hålets omkrets 100 mm över botten 7.85 cm inom 0,1 mm

  Scenario: För tunt gods ger en massiv stock
    Givet modellen "rund" med huvudomkrets 57 cm och ovalförhållande 1.23
    Och parametern "wall" är 2
    När jag laddar ner STL-filen
    Så är volymen densamma som den massiva stockens
