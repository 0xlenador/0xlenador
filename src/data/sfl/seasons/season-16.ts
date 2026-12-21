import type { SflSeasonData } from "./types"

// Assets recortados/centrados locales (src/assets/)
import duendeShoesImg from "../../../assets/img/guias/sfl-season-16/duende_shoes.png"
import duendePantsImg from "../../../assets/img/guias/sfl-season-16/duende_pants.png"
import duendeShirtImg from "../../../assets/img/guias/sfl-season-16/duende_shirt.png"
import duendeHatImg from "../../../assets/img/guias/sfl-season-16/duende_hat.png"
import pigOnesieImg from "../../../assets/img/guias/sfl-season-16/pig_onesie.png"
import herculesBeetleHatImg from "../../../assets/img/guias/sfl-season-16/hercules_beetle_hat.png"

import gourmetHourglassImg from "../../../assets/img/guias/sfl-season-16/gourmet_hourglass.webp"
import harvestHourglassImg from "../../../assets/img/guias/sfl-season-16/harvest_hourglass.webp"
import timberHourglassImg from "../../../assets/img/guias/sfl-season-16/timber_hourglass.webp"
import blossomHourglassImg from "../../../assets/img/guias/sfl-season-16/blossom_hourglass.webp"
import fisherHourglassImg from "../../../assets/img/guias/sfl-season-16/fisher_hourglass.webp"
import orchardHourglassImg from "../../../assets/img/guias/sfl-season-16/orchard_hourglass.webp"
import oreHourglassImg from "../../../assets/img/guias/sfl-season-16/ore_hourglass.webp"

import duendeMonumentImg from "../../../assets/img/guias/sfl-season-16/duende_monument.webp"
import strawHouseImg from "../../../assets/img/guias/sfl-season-16/straw_house.webp"
import miningDrillImg from "../../../assets/img/guias/sfl-season-16/mining_drill.webp"
import minersBedImg from "../../../assets/img/guias/sfl-season-16/miners_bed.webp"
import cloverCoinImg from "../../../assets/img/guias/sfl-season-16/clover_coin.webp"

import mushroomChickenImg from "../../../assets/img/guias/sfl-season-16/mushroom_chicken.webp"
import ladybugCowImg from "../../../assets/img/guias/sfl-season-16/ladybug_cow.webp"
import beetleSheepImg from "../../../assets/img/guias/sfl-season-16/beetle_sheep.webp"
import cyclopsBloomImg from "../../../assets/img/guias/sfl-season-16/cyclops_bloom.webp"

import brickHouseImg from "../../../assets/img/guias/sfl-season-16/brick_house.webp"
import giantTruffleImg from "../../../assets/img/guias/sfl-season-16/giant_truffle.webp"
import bigBadWolfImg from "../../../assets/img/guias/sfl-season-16/big_bad_wolf.webp"
import piggyBankImg from "../../../assets/img/guias/sfl-season-16/piggy_bank.webp"

import ticketImg from "../../../assets/img/guias/sfl-season-16/beetle_wing.webp"
import raffleTicketImg from "../../../assets/img/guias/sfl-season-16/raffle_ticket.png"
import treasureChestImg from "../../../assets/img/guias/sfl-season-16/treasure_chest.webp"

/**
 * Datos verificados de Sunflower Land — Temporada / Capítulo 16: Cave Dwellers.
 *
 * Los datos de La Cueva, Cerdos, Recetas y Peces Maravilla se leen directamente
 * desde los JSON maestros de solo lectura en `src/content/data/sfl/` para evitar
 * duplicación y desincronización con las calculadoras.
 */
export const season16Data: SflSeasonData = {
  number: 16,
  slug: "cave-dwellers",
  name: "Cave Dwellers",
  dates: {
    start: "2026-11-02",
    end: "2027-02-01",
  },
  ticket: {
    name: "Duende Cap",
    legacyName: "Beetle Wing",
    image: ticketImg,
  },
  permanentFeatures: [
    {
      es: "La Cueva (Petal Paradise, Nv. 11) + Myco Bin, Mud, Setas y Escarabajos",
      en: "The Cave (Petal Paradise, Lv. 11) + Myco Bin, Mud, Mushrooms & Beetles",
    },
    {
      es: "Pocilga / Pigpen (Petal Paradise, Nv. 30) + Cerdos, Slops, Trufas y Pig Bristles",
      en: "Pigpen (Petal Paradise, Lv. 30) + Pigs, Slops, Truffles & Pig Bristles",
    },
    {
      es: "Recetas gourmet con Trufas y Truffle Seasoning en el Aging Shed",
      en: "Truffle gourmet recipes & Truffle Seasoning in the Aging Shed",
    },
  ],
  temporaryFeatures: [
    {
      es: "Megastore de Stella y Chapter Track (60 hitos) con Duende Caps",
      en: "Stella's Megastore & Chapter Track (60 milestones) with Duende Caps",
    },
    {
      es: "4 Mutantes del capítulo, 3 Peces Maravilla, Subastas, Rifas semanales y Crafting Box",
      en: "4 Chapter Mutants, 3 Marine Marvels, Auctions, Weekly Raffles & Crafting Box",
    },
  ],
  store: {
    vipFlowerDiscount: true,
    vipBonusTickets: 2,
    items: [
      {
        id: "duende-shoes",
        name: "Duende Shoes",
        category: "wearable",
        image: duendeShoesImg,
        cost: "5,000",
        currency: "coins",
        boost: {
          es: "+1 Duende Cap en entregas, chores y bounties",
          en: "+1 Duende Cap on deliveries, chores & bounties",
        },
      },
      {
        id: "duende-pants",
        name: "Duende Pants",
        category: "wearable",
        image: duendePantsImg,
        cost: "10",
        currency: "flower",
        vipDiscount: true,
        boost: {
          es: "+1 Duende Cap en entregas, chores y bounties",
          en: "+1 Duende Cap on deliveries, chores & bounties",
        },
      },
      {
        id: "duende-shirt",
        name: "Duende Shirt",
        category: "wearable",
        image: duendeShirtImg,
        cost: "50",
        currency: "flower",
        vipDiscount: true,
        boost: {
          es: "+1 Duende Cap en entregas, chores y bounties",
          en: "+1 Duende Cap on deliveries, chores & bounties",
        },
      },
      {
        id: "duende-hat",
        name: "Duende Hat",
        category: "wearable",
        image: duendeHatImg,
        cost: "9,000",
        currency: "ticket",
        boost: {
          es: "-10% tiempo en cultivos y frutas",
          en: "-10% crop & fruit patch time",
        },
      },
      {
        id: "duende-monument",
        name: "Duende Monument",
        category: "collectible",
        image: duendeMonumentImg,
        cost: "4,000",
        currency: "ticket",
        boost: {
          es: "-10% recursos y tiempo de expansión",
          en: "-10% expansion resources & time",
        },
        note: {
          es: "Monumento 3x3 (se completa con Cheers comunitarios)",
          en: "3x3 Monument (completed via community Cheers)",
        },
      },
      {
        id: "straw-house",
        name: "Straw House",
        category: "collectible",
        image: strawHouseImg,
        cost: "9,000",
        currency: "ticket",
        boost: {
          es: "x0.9 tiempo en compostadores y 3x gusanos / fertilizante base",
          en: "x0.9 composter time & 3x base worms / fertilizer",
        },
      },
      {
        id: "double-bed",
        name: "Double Bed",
        category: "collectible",
        image: "/img/sunflowerland/powerups/double_bed.webp",
        cost: "9,000",
        currency: "ticket",
        boost: {
          es: "+1 espacio de Farmhand adicional",
          en: "+1 additional Farmhand slot",
        },
      },
      {
        id: "pot-of-luck",
        name: "Pot of Luck",
        category: "other",
        image: cloverCoinImg,
        cost: "250",
        currency: "clover",
        boost: {
          es: "+Suerte en excavación de artefactos del desierto",
          en: "+Luck in desert artifact digging",
        },
      },
      {
        id: "gourmet-hourglass",
        name: "Gourmet Hourglass",
        category: "hourglass",
        image: gourmetHourglassImg,
        cost: "100",
        currency: "ticket",
        boost: {
          es: "-50% tiempo de cocción (temporal)",
          en: "-50% cooking time (temporary)",
        },
      },
      {
        id: "harvest-hourglass",
        name: "Harvest Hourglass",
        category: "hourglass",
        image: harvestHourglassImg,
        cost: "200",
        currency: "ticket",
        boost: {
          es: "-25% tiempo de crecimiento en cultivos",
          en: "-25% crop growth time",
        },
      },
      {
        id: "timber-hourglass",
        name: "Timber Hourglass",
        category: "hourglass",
        image: timberHourglassImg,
        cost: "200",
        currency: "ticket",
        boost: {
          es: "-25% recuperación de árboles",
          en: "-25% tree recovery time",
        },
      },
      {
        id: "blossom-hourglass",
        name: "Blossom Hourglass",
        category: "hourglass",
        image: blossomHourglassImg,
        cost: "200",
        currency: "ticket",
        boost: {
          es: "-25% tiempo de crecimiento en flores",
          en: "-25% flower growth time",
        },
      },
      {
        id: "fishers-hourglass",
        name: "Fisher's Hourglass",
        category: "hourglass",
        image: fisherHourglassImg,
        cost: "200",
        currency: "ticket",
        boost: {
          es: "-25% recuperación en pesca",
          en: "-25% fishing recovery time",
        },
      },
      {
        id: "orchard-hourglass",
        name: "Orchard Hourglass",
        category: "hourglass",
        image: orchardHourglassImg,
        cost: "200",
        currency: "ticket",
        boost: {
          es: "-25% tiempo de crecimiento en frutales",
          en: "-25% fruit growth time",
        },
      },
      {
        id: "ore-hourglass",
        name: "Ore Hourglass",
        category: "hourglass",
        image: oreHourglassImg,
        cost: "400",
        currency: "ticket",
        boost: {
          es: "-50% recuperación de minerales",
          en: "-50% mineral recovery time",
        },
      },
    ],
  },
  track: {
    totalMilestones: 60,
    howToEarn: {
      es: "Acumulas Puntos de Capítulo y Duende Caps completando entregas diarias a NPCs, tareas semanales (Chores) y Bounties. Los wearables Duende (+1 c/u) y el pase VIP (+2 extra en entregas y chores) aceleran el progreso.",
      en: "Earn Chapter Points and Duende Caps by completing daily NPC deliveries, weekly chores, and bounties. Duende wearables (+1 each) and VIP membership (+2 extra on deliveries and chores) accelerate progress.",
    },
    freeSummary: {
      es: "Abierta a todas las granjas sin coste. Entrega recursos, Coins, Duende Caps, Chapter Raffle Tickets y recompensas de progreso base a lo largo de los 60 hitos.",
      en: "Open to every farm at no cost. Grants resources, Coins, Duende Caps, Chapter Raffle Tickets, and base progression milestones across all 60 levels.",
    },
    vipSummary: {
      es: "Requiere membresía VIP activa. Suma +2 tickets por entrega/chore, -50% en ítems de $FLOWER en Megastore y desbloquea los NFTs/SFTs exclusivos de la fila VIP (reclamación retroactiva).",
      en: "Requires an active VIP membership. Grants +2 bonus tickets per delivery/chore, -50% on $FLOWER Megastore items, and unlocks exclusive VIP-row NFTs/SFTs (retroactive claim).",
    },
    highlights: [
      {
        id: "pig-onesie",
        name: "Pig Onesie",
        track: "vip",
        type: "wearable",
        milestone: { es: "Chapter Track", en: "Chapter Track" },
        image: pigOnesieImg,
        boost: {
          es: "+5% Feed XP a todos los animales (excepto Beetles)",
          en: "+5% Feed XP to Animals (except Beetles)",
        },
      },
      {
        id: "ascension-staff",
        name: "Ascension Staff",
        track: "vip",
        type: "wearable",
        milestone: { es: "Chapter Track", en: "Chapter Track" },
        image: "/img/sunflowerland/powerups/wearables/Ascension Staff.webp",
        boost: {
          es: "Reduce el tiempo de enfriamiento de Power Skills",
          en: "Shortens Power Skill cooldowns",
        },
      },
      {
        id: "spooky-bed",
        name: "Spooky Bed (Miner's Bed)",
        track: "vip",
        type: "structure",
        milestone: { es: "Nivel 40 VIP", en: "VIP Level 40" },
        image: minersBedImg,
        boost: {
          es: "Desbloquea el espacio para el 14º Farmhand",
          en: "Unlocks the 14th Farmhand housing slot",
        },
      },
      {
        id: "mining-drill",
        name: "Mining Drill",
        track: "free",
        type: "collectible",
        milestone: { es: "Chapter Track", en: "Chapter Track" },
        image: miningDrillImg,
        boost: null,
        note: {
          es: "Coleccionable temático del track (no confundir con Sand Drill consumible)",
          en: "Themed track collectible (not to be confused with consumable Sand Drill)",
        },
      },
    ],
  },
  mutants: {
    note: {
      es: "Los 3 mutantes ganaderos tienen una probabilidad rara de aparecer al recolectar de sus respectivos animales (mejorable con skills y potenciadores de mutación). La flor mutante sale al cosechar flores en los Flower Beds durante el capítulo.",
      en: "The 3 livestock mutants have a rare drop chance when collecting from their respective animals (improvable via mutant skills and boosts). The mutant flower drops when harvesting Flower Beds during the chapter.",
    },
    items: [
      {
        id: "mushroom-chicken",
        name: "Mushroom Chicken",
        kind: "animal",
        image: mushroomChickenImg,
        source: {
          es: "Drop raro al recolectar huevos de Gallinas (Hen House)",
          en: "Rare drop when collecting eggs from Chickens (Hen House)",
        },
        boost: {
          es: "+0.5 Crimstone cada 5ª roca de Crimstone minada",
          en: "+0.5 Crimstone every 5th Crimstone rock mined",
        },
      },
      {
        id: "ladybug-cow",
        name: "Ladybug Cow",
        kind: "animal",
        image: ladybugCowImg,
        source: {
          es: "Drop raro al ordeñar Vacas en el Establo (Barn)",
          en: "Rare drop when milking Cows in the Barn",
        },
        boost: {
          es: "+1 Oil por cada perforación de Oil Drill",
          en: "+1 Oil per Oil Drill extraction",
        },
      },
      {
        id: "beetle-sheep",
        name: "Beetle Sheep",
        kind: "animal",
        image: beetleSheepImg,
        source: {
          es: "Drop raro al esquilar Ovejas en el Establo (Barn)",
          en: "Rare drop when shearing Sheep in the Barn",
        },
        boost: {
          es: "x0.925 (-7.5%) tiempo de sueño en Ovejas",
          en: "x0.925 (-7.5%) Sheep sleep duration",
        },
      },
      {
        id: "cyclops-bloom",
        name: "Cyclops Bloom",
        kind: "flower",
        image: cyclopsBloomImg,
        source: {
          es: "Drop raro al cultivar y cosechar flores en Flower Beds",
          en: "Rare drop when cross-breeding & harvesting Flower Beds",
        },
        boost: {
          es: "-20% tiempo de procesamiento en el Fish Market",
          en: "-20% Fish Market processing time",
        },
      },
    ],
  },
  marvelsChapter: "Cave Dwellers",
  craftingBox: {
    note: {
      es: "Recetas por tiempo limitado disponibles solo durante Cave Dwellers en la Crafting Box (3x3). El juego no publica la cuadrícula oficial; la comunidad descubre las combinaciones.",
      en: "Time-limited recipes only craftable during Cave Dwellers inside the 3x3 Crafting Box. The game does not publish official grid recipes; they are community-discovered.",
    },
    items: [
      {
        id: "pig-plush",
        name: "Pig Plush",
        image: null,
        boost: null,
        note: {
          es: "Coleccionable temporal 1x1 de Crafting Box",
          en: "1x1 seasonal Crafting Box collectible",
        },
      },
      {
        id: "pig-doll",
        name: "Pig Doll",
        image: null,
        boost: null,
        note: {
          es: "Coleccionable temporal 1x2 de Crafting Box",
          en: "1x2 seasonal Crafting Box collectible",
        },
      },
    ],
  },
  auctions: {
    note: {
      es: "Subastas a ciegas en la Casa de Subastas de la Plaza (Hammerin' Harry). Pujas reembolsables al 100% si no ganas y límite de 1 unidad por granja. Las fechas marcadas como «Por confirmar» se irán completando conforme se publiquen los lotes exactos.",
      en: "Blind auctions at Hammerin' Harry's Plaza Auction House. 100% refundable if outbid, limited to 1 win per farm. Dates marked 'TBD' will be updated as exact lots are confirmed.",
    },
    items: [
      {
        id: "brick-house",
        name: "Brick House",
        itemType: "collectible",
        image: brickHouseImg,
        lots: 120,
        boostLines: [
          {
            es: "-25% coste de Crimstone en expansiones",
            en: "-25% Crimstone expansion cost",
          },
          {
            es: "-5% coste de Coins en expansiones",
            en: "-5% expansion Coins",
          },
        ],
        rounds: [
          { currency: "flower", date: { es: "30 Nov", en: "30 Nov" } },
          { currency: "gems", date: { es: "16 Dic", en: "16 Dec" } },
          { currency: "ticket", date: { es: "8 Ene", en: "8 Jan" } },
        ],
      },
      {
        id: "giant-truffle",
        name: "Giant Truffle",
        itemType: "collectible",
        image: giantTruffleImg,
        lots: null,
        boostLines: [
          {
            es: "+30% Bumpkin XP en comida (excl. pescado)",
            en: "+30% Bumpkin XP from non-fish food",
          },
          {
            es: "+60% XP en Smoothie Shack y Deli",
            en: "+60% XP from Smoothie Shack & Deli",
          },
        ],
        rounds: [
          { currency: "flower", date: null },
          { currency: "gems", date: { es: "23–24 Dic", en: "23–24 Dec" } },
          { currency: "ticket", date: null },
        ],
      },
      {
        id: "hercules-beetle-hat",
        name: "Hercules Beetle Hat",
        itemType: "wearable",
        image: herculesBeetleHatImg,
        lots: null,
        boostLines: [
          {
            es: "-25% coste de Obsidian en expansiones",
            en: "-25% Obsidian expansion cost",
          },
        ],
        rounds: [
          { currency: "flower", date: null },
          { currency: "gems", date: null },
          { currency: "ticket", date: null },
        ],
      },
      {
        id: "stick-house",
        name: "Stick House",
        itemType: "collectible",
        image: null,
        lots: null,
        boostLines: [],
        rounds: [
          { currency: "flower", date: null },
          { currency: "gems", date: null },
          { currency: "ticket", date: { es: "4–5 Ene", en: "4–5 Jan" } },
        ],
      },
      {
        id: "piggy-bank",
        name: "Piggy Bank",
        itemType: "collectible",
        image: piggyBankImg,
        lots: null,
        boostLines: [],
        rounds: [
          { currency: "flower", date: null },
          { currency: "gems", date: null },
          { currency: "ticket", date: { es: "4 Ene", en: "4 Jan" } },
        ],
      },
      {
        id: "big-bad-wolf",
        name: "Big Bad Wolf",
        itemType: "collectible",
        image: bigBadWolfImg,
        lots: null,
        boostLines: [],
        rounds: [
          { currency: "flower", date: null },
          { currency: "gems", date: null },
          { currency: "ticket", date: { es: "4–5 Ene", en: "4–5 Jan" } },
        ],
      },
    ],
  },
  raffles: {
    frequency: {
      es: "Sorteos Semanales de Capítulo (+ Rifa Mensual de Buds)",
      en: "Weekly Chapter Draws (+ Monthly Bud Raffle)",
    },
    location: {
      es: "Cofre «Prizes» en la Casa del Subastador (Plaza) o desde el Chapter Dashboard",
      en: "«Prizes» chest at the Plaza Auctioneer House or directly via Chapter Dashboard",
    },
    summary: {
      es: "A diferencia de las subastas donde gana la puja más alta, las rifas permiten que cualquier jugador gane premios semanales (NFTs, Gemas, cajas y recursos) proporcionalmente a sus entradas.",
      en: "Unlike blind auctions where top bids win, weekly raffles give any participating player a proportional chance to win prizes (NFTs, Gems, boxes & resources) based on submitted entries.",
    },
    entryWeights: [
      {
        id: "chapter-raffle-ticket",
        name: "Chapter Raffle Ticket",
        image: raffleTicketImg,
        entries: 1,
        source: {
          es: "Recompensas del Chapter Track — permite participar sin gastar tus Duende Caps de la Megastore",
          en: "Earned on the Chapter Track — lets you enter without burning Megastore Duende Caps",
        },
      },
      {
        id: "chapter-ticket",
        name: "Duende Cap",
        image: ticketImg,
        entries: 10,
        source: {
          es: "Divisa del capítulo (entregas, chores y bounties) — ideal solo para excedentes tras completar la Megastore",
          en: "Chapter currency (deliveries, chores & bounties) — best reserved for surplus after Megastore priorities",
        },
      },
      {
        id: "prize-ticket",
        name: "Prize Ticket",
        image: treasureChestImg,
        entries: 200,
        source: {
          es: "Exclusivo para la rifa mensual de Bud NFTs (cofres de Plaza y recompensas especiales)",
          en: "Exclusive to the monthly Bud NFT raffle (Plaza chests and special rewards)",
        },
      },
    ],
    rules: [
      {
        es: "Puedes añadir entradas hasta el cierre de cada sorteo semanal.",
        en: "You can keep adding entries until each weekly raffle closes.",
      },
      {
        es: "Límite de 1 premio mayor por granja en cada sorteo para evitar monopolios.",
        en: "Capped at 1 major prize per farm per draw to prevent monopolies.",
      },
      {
        es: "Prioridad operativa: asegura primero tus objetivos fijos en la Megastore antes de quemar Duende Caps en rifas.",
        en: "Operational priority: secure your guaranteed Megastore goals before burning Duende Caps in raffles.",
      },
    ],
  },
}
