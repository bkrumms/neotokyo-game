'use strict';

/**
 * NeoTokyo looks for each item base. Stats come from the base (equipment.js);
 * trait names use Item Cache metadata (Weapon, Helm and Apparel). A matched
 * set may have the same name in different slots. Preserve the original spelling.
 * Format: 'art id|Name'. Save files use the art ID, so keep IDs stable across renames.
 */
var ITEM_LOOKS = (function () {
  var w = function (list) { return pack('weapon', list); };
  var h = function (list) { return pack('helm', list); };
  var c = function (list) { return pack('cloth', list); };
  var p = function (list) { return pack('pants', list); };
  function pack(folder, list) {
    return list.map(function (entry) {
      var parts = entry.split('|');
      return { art: folder + '/' + parts[0], name: parts[1] };
    });
  }
  return {
    // Game-only separates use the set's original number for save migration.
    slacks: p(['11|Rose Jeans', '12|Orchid Track Pants', '13|Tangerine Stitch Jeans', '4|Indigo Wrap Pants', '5|Bar Denim', '25|Service Slacks', '26|Island Jeans', '20|Prism Track Pants', '56|Super Italian Overalls', '22|Amethyst Trousers']),
    cargos: p(['0|Courier Cargos', '10|Grunt Field Pants', '6|Scavenger Cargos', '2|Workshop Jeans', '19|Harbour Joggers', '18|Violet Joggers', '17|Midnight Joggers', '51|Ranger Breeches']),
    trousers: p(['3|Cabaret Slacks', '7|Scavenger Patrol Pants', '8|Canvas Cargos', '14|Pinstripe Trousers', '15|Magenta Trousers', '16|Charcoal Trousers', '21|Kimono Leg Wraps', '28|School Slacks', '27|Rave Joggers', '33|Lime Joggers', '40|Akira Track Pants', '42|Saffron Leg Wraps']),
    guards: p(['9|Grunt Leg Plates', '23|Steel Leg Guards', '30|Cyber Leg Guards', '31|Neo Greaves', '36|Mecha Ninja Guards', '1|Foundry Patrol Pants', '39|Space Suit Pants', '52|Chief Master Greaves', '53|Doom Man Leg Plates', '55|Metraidish Greaves']),
    greaves: p(['35|Demon Leg Plates', '37|Giant Mech Greaves', '41|Angel Leg Guards', '50|Dark Space Patrol Pants', '32-0|Zombie Robot Greaves', '34|Power Greaves', '24|Ninja Leg Wraps', '29|Cyber Samurai Guards']),

    knife: w(['0|Pocket Knife', '3|Brass Knuckles', '2-0|Rolled Up Newspaper']),
    saber: w(['5-0|Sword', '17|Golden Sock']),
    blade: w(['9-0|Cyber Katana', '16-0|Light Saber']),
    cleaver: w(['15-0|Charge Blade', '21|Energy Sword']),
    greatsword: w(['23-0|Buster Sword', '19-0|Golden Hilt Red Light Saber']),
    colossus: w(['25-0|Blades of Chaos', '20-0|Sword of Masters']),
    pistol: w(['6|Pistol', '1|Pea Shooter', '4|Taser', '11|50 Cal Magnum']),
    rifle: w(['7|Rifle', '14|Super Shotgun', '13|Minigun', '10|Plasma Rifle']),
    cannon: w(['12|Missile Launcher', '18|Gravity Gun']),
    arc: w(['22|BFG 9000', '24|Metraid Hand Blaster']),

    rags: c(['11|Tee Shirt 1', '12|Tee Shirt 2', '13|Tee Shirt 3', '4|Bar Outfit 2', '5|Bar Outfit 3', '25|Service', '26|Hawaiian', '20|Rave', '56|Super Italian Guy', '22|No Shirt']),
    vest: c(['0|Work Clothes 1', '10|Grunt 2', '6|Scavenger 1', '2|Work Clothes 3', '19|Hoodie 3', '18|Hoodie 2', '17|Hoodie 1', '51|Tri-Angle Hero']),
    coat: c(['3|Bar Outfit 1', '7|Scavenger 2', '8|Scavenger 3', '14|Suit 1', '15|Suit 2', '16|Suit 3', '21|Kimono', '28|School', '27|Rave Hoodie', '33|Onesie', '40|Akira Jacket', '42|Translucent']),
    plate: c(['9|Grunt 1', '23|Armor', '30|Cyber Suit', '31|Neo Armor', '36|Mecha Ninja', '1|Work Clothes 2', '39|Space Suit', '52|Chief Master', '53|Doom Man', '55|Metraidish']),
    aegis: c(['35|Demon Suit', '37|Giant Mech', '41|Angel with Wings', '50|Dark Space Wizard', '32-0|Zombie Robot', '34|Power Suit', '24|Ninja Garb', '29|Cyber Samurai']),

    band: h(['0|VR Visor', '17|Middle Class Helm 1', '51|Tri-Angle Hero', '7|Business Helmet 2', '8|Business Helmet 3', '27|Beer Hat helm', '56|Super Italian Guy', '30|Samurai Mask']),
    visor: h(['1|Motocross Helmet', '2|Gas Mask', '6|Business Helmet 1', '13|Blitz Ball Fan Helmet 1', '14|Blitz Ball Fan Helmet 2', '18|Middle Class Helm 2', '19|Construction Helmet', '21|Blitz Ball Player', '28|DJ Helm', '47|Crypto Punk', '16|Rave Helmet 2']),
    helm: h(['3|Typical Cyber Helm 1', '4|Typical Cyber Helm 2', '5|Typical Cyber Helm 3', '9|Trash Helmet', '10|Robot Head', '11|Cyber Football 1', '12|Cyber Football 2', '15|Rave Helmet 1', '20|VIP Robot Head', '22|Shark Helm', '23|Medieval', '24|Soldier 1', '25|Soldier 2', '26|Pilot Helm', '29|Ghost Robot', '37|Luxury Robot', '52|Chief Master', '53|Doom Man', '55|Metraidish']),
    crown: h(['31|Fire Helm', '32|Ice Helm', '33|Electric Helm', '34|Water Helm', '35|Ape Helm', '36|Zombie Robot', '38|Dwemer Robot', '39|Skull', '40|Gold Skull', '41|Gold Robot', '42|Diamond Multi Color Samurai', '43|Demon', '45|Giant Mech', '46|Bored Ape', '50|Dark Space Wizard', '54|Ichigo']),
  };
})();

// Pants have square inventory renders instead of cropped portrait sprites.
if (typeof ITEM_ART !== 'undefined') {
  Object.values(ITEM_LOOKS).flat().forEach(function (look) {
    if (look.art.startsWith('pants/')) ITEM_ART[look.art] = { w: 96, h: 96 };
  });
}
if (typeof window !== 'undefined') window.ITEM_LOOKS = ITEM_LOOKS;
