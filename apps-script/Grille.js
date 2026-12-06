/** Grille de prix : copie générée de config/pricing.yaml (python pipeline/export_grid.py). Ne pas modifier ici. */
var GRILLE = {
 "arrondi_euros": 1,
 "alias": {
  "mug": "tasse",
  "gobelet": "tasse",
  "deco": "déco",
  "medaillon": "médaillon",
  "suspension": "peinture",
  "ex": "ex-voto",
  "porte-couteaux": "porte-couteau"
 },
 "types": {
  "vase": {
   "dimension": "hauteur_mm",
   "paliers": [
    [
     70,
     17
    ],
    [
     100,
     19
    ]
   ],
   "au_dela": 35,
   "tailles": [
    "Mini",
    "Petit",
    "Moyen"
   ]
  },
  "pichet": {
   "dimension": "diametre_mm",
   "paliers": [
    [
     75,
     35
    ],
    [
     90,
     38
    ]
   ],
   "au_dela": 45,
   "tailles": [
    "Petit",
    "Moyen",
    "Grand"
   ]
  },
  "bol": {
   "dimension": "diametre_mm",
   "paliers": [
    [
     139,
     19
    ],
    [
     169,
     26
    ]
   ],
   "au_dela": 37,
   "tailles": [
    "Petit",
    "Moyen",
    "Grand"
   ]
  },
  "tasse": {
   "dimension": "hauteur_mm",
   "paliers": [
    [
     80,
     13
    ]
   ],
   "au_dela": 20,
   "tailles": [
    "Expresso",
    "Mug"
   ]
  },
  "assiette": {
   "dimension": "diametre_mm",
   "paliers": [
    [
     174,
     24
    ]
   ],
   "au_dela": 28,
   "tailles": [
    "Petite",
    "Grande"
   ]
  },
  "médaillon": {
   "dimension": "plus_grande",
   "paliers": [
    [
     30,
     2
    ]
   ],
   "au_dela": 4,
   "tailles": [
    "Moins de 3 cm",
    "3 cm et plus"
   ]
  },
  "porte-savon": {
   "prix": 20
  },
  "peinture": {
   "prix": 28
  },
  "ex-voto": {
   "prix": 25
  },
  "déco": {
   "prix": 7
  },
  "porte-couteau": {
   "prix": 4
  }
 }
};
