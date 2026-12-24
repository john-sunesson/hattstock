# language: sv
Egenskap: Filerna går att skriva ut
  Varje del ska vara en tät kropp som står plant på byggplattan,
  och sidan ska säga ifrån när något inte får plats på P1S/X2D.

  Abstrakt Scenario: Varje del är en tät kropp som står på plattan
    Givet modellen "<modell>" med huvudomkrets 57 cm och ovalförhållande 1.23
    Och parametern "<parameter>" är <värde>
    När jag laddar ner STL-filen
    Så är varje del en tät kropp med positiv volym
    Och varje del står plant på z = 0

    Exempel:
      | modell | parameter | värde |
      | rund   | stand     | 0     |
      | rund   | stand     | 25    |
      | platt  | stand     | 30    |
      | cloche | fullness  | 3.5   |
      | bratte | parts     | 1     |
      | bratte | parts     | 2     |
      | bratte | parts     | 4     |

  Scenario: En kullstock i största storlek får plats
    Givet modellen "cloche" med huvudomkrets 66 cm och ovalförhållande 1.35
    Och parametern "height" är 230
    Så får alla delar plats på byggplattan

  Scenario: Ett brett brätte får inte plats i ett stycke
    Givet modellen "bratte" med huvudomkrets 57 cm och ovalförhållande 1.23
    Och parametern "width" är 80
    Och parametern "parts" är 1
    Så får stocken inte plats på byggplattan

  Scenario: Samma brätte får plats när det delas i fyra
    Givet modellen "bratte" med huvudomkrets 57 cm och ovalförhållande 1.23
    Och parametern "width" är 80
    Och parametern "parts" är 4
    Så får alla delar plats på byggplattan

  Abstrakt Scenario: Varje modell går att ladda ner med förvalda värden
    Givet modellen "<modell>" med huvudomkrets 57 cm och ovalförhållande 1.23
    Så får alla delar plats på byggplattan

    Exempel:
      | modell |
      | rund   |
      | platt  |
      | cloche |
      | bratte |

  Scenario: Brättestocken delas automatiskt i så få delar som möjligt
    Givet modellen "bratte" med huvudomkrets 57 cm och ovalförhållande 1.23
    Och parametern "width" är 40
    När jag laddar ner STL-filen
    Så består nedladdningen av 2 delar
    Och är hålets omkrets 5 mm över botten 57 cm inom 0,1 mm

  Scenario: 3MF-filen innehåller samma delar som STL-filen
    Givet modellen "bratte" med huvudomkrets 57 cm och ovalförhållande 1.23
    Och parametern "parts" är 4
    När jag laddar ner 3MF-filen
    Så innehåller 3MF-filen 4 objekt med samma antal trianglar som delarna
