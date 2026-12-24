// 3.0 Free Play geography: a rough map of the South in 1861 (longitude, latitude), from which the State, Region and
// Nation maps are cut. Coastline, the Mississippi and Ohio, the lesser rivers and the uplands follow the real land at
// a coarse scale; state lines are a nearest-seed split on either side of the Mississippi and the Ohio, which keeps the
// big river borders right and the rest close enough for a game. Town and county names are real places of the period.

// ---- states ----
// side: which bank of the Mississippi (w/e); north: lies north of the Ohio. csa: seceded in 1861. bloc: who it
// belongs to in Free Play (csa = a playable Southern state, union, alliance, foreign).
export const STATES = {
  MS: { name: 'Mississippi', adj: 'Mississippian', side: 'e', bloc: 'csa', seeds: [[-89.7, 32.6], [-89.6, 34.3], [-89.4, 31.2]], box: [-91.7, -88.1, 30.1, 35.0],
    capital: ['Jackson', -90.18, 32.3], color: 0xb8322a, color2: 0xe8dcc0,
    towns: ['Vicksburg', 'Natchez', 'Corinth', 'Holly Springs', 'Oxford', 'Grenada', 'Columbus', 'Meridian', 'Biloxi', 'Pascagoula', 'Yazoo City', 'Greenville', 'Port Gibson', 'Woodville', 'Brandon', 'Canton', 'Kosciusko', 'Aberdeen', 'Okolona', 'Iuka', 'Brookhaven', 'Raymond', 'Liberty', 'Paulding', 'Philadelphia', 'Carrollton', 'Macon', 'Starkville', 'Pontotoc', 'Ripley', 'Hernando', 'Friars Point', 'Sardis', 'Lexington', 'Sharon', 'Shubuta', 'Augusta', 'Monticello', 'Gainesville', 'Mississippi City'],
    trait: 'River and cotton country. Farms and mills on the river yield more.' },
  AL: { name: 'Alabama', adj: 'Alabamian', side: 'e', bloc: 'csa', seeds: [[-86.8, 32.8], [-86.7, 34.4], [-87.9, 31.2]], box: [-88.5, -84.9, 30.2, 35.0],
    capital: ['Montgomery', -86.3, 32.38], color: 0x8a2a5a, color2: 0xf0e6d0,
    towns: ['Mobile', 'Selma', 'Tuscaloosa', 'Huntsville', 'Florence', 'Decatur', 'Talladega', 'Eufaula', 'Greensboro', 'Demopolis', 'Gainesville', 'Jacksonville', 'Gadsden', 'Athens', 'Tuskegee', 'Opelika', 'Wetumpka', 'Claiborne', 'Cahaba', 'Marion', 'Livingston', 'Troy', 'Abbeville', 'Blakely', 'Elyton', 'Guntersville', 'Courtland', 'Tuscumbia', 'Greenville', 'Union Springs'],
    trait: 'Black Belt cotton and iron in the hills. Mines and foundries are cheaper.' },
  GA: { name: 'Georgia', adj: 'Georgian', side: 'e', bloc: 'csa', seeds: [[-83.6, 32.6], [-84.3, 34.3], [-82.3, 31.3], [-81.6, 32.6]], box: [-85.6, -80.8, 30.4, 35.0],
    capital: ['Milledgeville', -83.23, 33.08], color: 0x3a6a8a, color2: 0xe8dcc0,
    towns: ['Savannah', 'Augusta', 'Macon', 'Columbus', 'Atlanta', 'Athens', 'Rome', 'Dalton', 'Albany', 'Americus', 'Thomasville', 'Valdosta', 'Brunswick', 'Darien', 'Waynesboro', 'Louisville', 'Sparta', 'Washington', 'Marietta', 'Griffin', 'LaGrange', 'Newnan', 'Cuthbert', 'Bainbridge', 'Hawkinsville', 'Dublin', 'Swainsboro', 'Statesboro', 'Elberton', 'Madison', 'Eatonton', 'Forsyth', 'Perry', 'Ringgold'],
    trait: 'The Empire State of the South. Railroads come early and markets pay better.' },
  FL: { name: 'Florida', adj: 'Floridian', side: 'e', bloc: 'csa', seeds: [[-81.6, 28.2], [-81.9, 30.0], [-85.0, 30.6], [-87.0, 30.7], [-81.2, 26.2]], box: [-87.6, -80.0, 25.0, 31.0],
    capital: ['Tallahassee', -84.28, 30.44], color: 0x2a8a7a, color2: 0xf0e6d0,
    towns: ['Pensacola', 'Jacksonville', 'St. Augustine', 'Fernandina', 'Key West', 'Tampa', 'Apalachicola', 'Cedar Key', 'Gainesville', 'Ocala', 'Palatka', 'Quincy', 'Marianna', 'Madison', 'Monticello', 'Lake City', 'Newnansville', 'Enterprise', 'Fort Myers', 'Fort Pierce', 'Milton', 'St. Marks', 'Brooksville', 'Micanopy'],
    trait: 'Swamp, salt and sea. Bayou and coast regions yield more.' },
  SC: { name: 'South Carolina', adj: 'Carolinian', side: 'e', bloc: 'csa', seeds: [[-80.9, 33.8], [-82.1, 34.5], [-79.8, 33.2]], box: [-83.4, -78.5, 32.0, 35.2],
    capital: ['Columbia', -81.03, 34.0], color: 0x2a3a7a, color2: 0xe8e8e8,
    towns: ['Charleston', 'Beaufort', 'Georgetown', 'Greenville', 'Spartanburg', 'Camden', 'Cheraw', 'Orangeburg', 'Aiken', 'Abbeville', 'Anderson', 'Pendleton', 'Sumter', 'Florence', 'Marion', 'Darlington', 'Lancaster', 'Chester', 'Yorkville', 'Union', 'Newberry', 'Edgefield', 'Barnwell', 'Walterboro', 'Kingstree', 'Conwayboro'],
    trait: 'First to leave the Union. The Gazette and the Chapel carry further here.' },
  NC: { name: 'North Carolina', adj: 'North Carolinian', side: 'e', bloc: 'csa', seeds: [[-79.0, 35.6], [-77.0, 35.6], [-81.8, 35.6], [-83.3, 35.3]], box: [-84.3, -75.5, 33.8, 36.6],
    capital: ['Raleigh', -78.64, 35.78], color: 0x6a4a2a, color2: 0xe8dcc0,
    towns: ['Wilmington', 'New Bern', 'Fayetteville', 'Charlotte', 'Salisbury', 'Greensboro', 'Asheville', 'Hillsborough', 'Goldsboro', 'Tarboro', 'Edenton', 'Elizabeth City', 'Beaufort', 'Washington', 'Plymouth', 'Kinston', 'Smithfield', 'Lumberton', 'Wadesboro', 'Morganton', 'Statesville', 'Lincolnton', 'Rutherfordton', 'Murphy', 'Boone', 'Wilkesboro', 'Danbury', 'Oxford', 'Warrenton', 'Halifax'],
    trait: 'Tar, pitch and turpentine. Timber is gathered faster.' },
  TN: { name: 'Tennessee', adj: 'Tennessean', side: 'e', bloc: 'csa', seeds: [[-86.6, 35.85], [-89.0, 35.7], [-84.0, 36.0], [-82.6, 36.3]], box: [-90.3, -81.6, 35.0, 36.7],
    capital: ['Nashville', -86.78, 36.16], color: 0x7a3a1a, color2: 0xe8dcc0,
    towns: ['Memphis', 'Knoxville', 'Chattanooga', 'Murfreesboro', 'Franklin', 'Columbia', 'Clarksville', 'Jackson', 'Shelbyville', 'Pulaski', 'Fayetteville', 'Tullahoma', 'McMinnville', 'Sparta', 'Cleveland', 'Athens', 'Greeneville', 'Jonesborough', 'Bristol', 'Kingsport', 'Morristown', 'Gallatin', 'Lebanon', 'Paris', 'Dover', 'Savannah', 'Bolivar', 'Covington', 'Union City', 'Trenton', 'Lawrenceburg', 'Winchester'],
    trait: 'Horse country and hill farms. Stables and cavalry are cheaper.' },
  VA: { name: 'Virginia', adj: 'Virginian', side: 'e', bloc: 'csa', seeds: [[-78.5, 37.5], [-76.8, 37.3], [-80.3, 37.2], [-82.3, 36.9], [-77.6, 38.4]], box: [-83.7, -75.2, 36.5, 39.0],
    capital: ['Richmond', -77.43, 37.54], color: 0x4a4a6a, color2: 0xd8b04a,
    towns: ['Petersburg', 'Norfolk', 'Lynchburg', 'Fredericksburg', 'Alexandria', 'Winchester', 'Charlottesville', 'Staunton', 'Lexington', 'Danville', 'Williamsburg', 'Yorktown', 'Suffolk', 'Portsmouth', 'Hampton', 'Culpeper', 'Manassas', 'Warrenton', 'Leesburg', 'Harrisonburg', 'Abingdon', 'Wytheville', 'Christiansburg', 'Salem', 'Farmville', 'Appomattox', 'Halifax', 'Bedford', 'Orange', 'Gordonsville'],
    trait: 'The Old Dominion. Its officers are the best trained: barracks troops shoot a little straighter.' },
  LA: { name: 'Louisiana', adj: 'Louisianan', side: 'w', bloc: 'csa', seeds: [[-92.3, 31.1], [-91.6, 30.1], [-92.9, 32.4], [-93.2, 30.3]], eastSeeds: [[-90.4, 30.25]], box: [-94.1, -88.8, 28.9, 33.1],
    capital: ['Baton Rouge', -91.19, 30.45], color: 0x5a2a8a, color2: 0xd8b04a,
    towns: ['New Orleans', 'Shreveport', 'Alexandria', 'Natchitoches', 'Opelousas', 'Lafayette', 'St. Martinville', 'New Iberia', 'Thibodaux', 'Houma', 'Donaldsonville', 'Plaquemine', 'Monroe', 'Minden', 'Homer', 'Mansfield', 'Lake Charles', 'Franklin', 'Clinton', 'Amite', 'Covington', 'Port Hudson', 'Harrisonburg', 'Vidalia', 'Lake Providence', 'Marksville', 'Abbeville', 'Breaux Bridge'],
    trait: 'Sugar, rice and the great port. Markets and banks pay more.' },
  AR: { name: 'Arkansas', adj: 'Arkansan', side: 'w', bloc: 'csa', seeds: [[-92.4, 34.8], [-93.6, 35.9], [-91.2, 35.6], [-92.3, 33.5]], box: [-94.7, -89.6, 33.0, 36.5],
    capital: ['Little Rock', -92.29, 34.75], color: 0x8a5a2a, color2: 0xf0e6d0,
    towns: ['Fort Smith', 'Fayetteville', 'Helena', 'Pine Bluff', 'Camden', 'Washington', 'Batesville', 'Van Buren', 'Arkadelphia', 'Hot Springs', 'Searcy', 'Jacksonport', 'Monticello', 'Clarksville', 'Dardanelle', 'Bentonville', 'Pocahontas', 'Princeton', 'El Dorado', 'Magnolia', 'Lewisburg', 'Des Arc', 'Augusta', 'Napoleon', 'Arkansas Post'],
    trait: 'Frontier hills and hunters. Sharpshooters see further.' },
  TX: { name: 'Texas', adj: 'Texan', side: 'w', bloc: 'csa', seeds: [[-97.5, 31.0], [-95.2, 30.6], [-98.2, 28.2], [-100.5, 32.5], [-101.8, 35.2], [-104.0, 31.2], [-97.6, 33.3], [-94.6, 32.3]], box: [-106.7, -93.5, 25.8, 36.5],
    capital: ['Austin', -97.74, 30.27], color: 0x6a1a1a, color2: 0xf0f0f0,
    towns: ['Galveston', 'Houston', 'San Antonio', 'Dallas', 'Nacogdoches', 'Jefferson', 'Marshall', 'Tyler', 'Waco', 'Fort Worth', 'Corpus Christi', 'Brownsville', 'Laredo', 'Victoria', 'Goliad', 'Gonzales', 'Seguin', 'New Braunfels', 'Fredericksburg', 'Brenham', 'Huntsville', 'Crockett', 'Clarksville', 'Paris', 'Sherman', 'Palestine', 'Indianola', 'Beaumont', 'El Paso', 'Fort Davis', 'San Augustine', 'Columbus', 'Belton', 'Weatherford', 'Fort Belknap', 'Fort Concho', 'Uvalde', 'Eagle Pass', 'Rio Grande City', 'Matagorda'],
    trait: 'Longhorns and open range. Herds give more food and cavalry ride faster.' },
  // the Union, the border states and territories (one faction on the Nation map)
  KY: { name: 'Kentucky', side: 'e', bloc: 'union', seeds: [[-85.3, 37.6], [-88.0, 36.95], [-83.5, 37.6], [-84.4, 38.5]], capital: ['Frankfort', -84.87, 38.2],
    towns: ['Louisville', 'Lexington', 'Bowling Green', 'Paducah', 'Covington', 'Maysville', 'Danville', 'Hopkinsville', 'Owensboro', 'Glasgow', 'Somerset', 'Richmond', 'Perryville', 'Mill Springs', 'Columbus', 'Henderson'] },
  MO: { name: 'Missouri', side: 'w', bloc: 'union', seeds: [[-92.5, 38.4], [-90.4, 36.7], [-92.4, 37.0], [-94.0, 37.4], [-91.0, 38.8]], capital: ['Jefferson City', -92.17, 38.58],
    towns: ['St. Louis', 'Springfield', 'Cape Girardeau', 'Rolla', 'Ironton', 'New Madrid', 'Sedalia', 'Boonville', 'Lexington', 'Independence', 'Neosho', 'Carthage', 'Pilot Knob', 'Ste. Genevieve', 'Hermann', 'Warrensburg'] },
  WV: { name: 'West Virginia', side: 'e', bloc: 'union', seeds: [[-80.6, 38.7], [-81.6, 38.1], [-79.4, 39.3]], capital: ['Wheeling', -80.72, 40.06],
    towns: ['Charleston', 'Parkersburg', 'Clarksburg', 'Grafton', 'Martinsburg', 'Harpers Ferry', 'Lewisburg', 'Beverly', 'Philippi', 'Morgantown', 'Point Pleasant', 'Romney'] },
  MD: { name: 'Maryland', side: 'e', bloc: 'union', seeds: [[-76.7, 39.2], [-78.4, 39.6], [-75.9, 38.6]], capital: ['Annapolis', -76.49, 38.98],
    towns: ['Baltimore', 'Frederick', 'Hagerstown', 'Cumberland', 'Sharpsburg', 'Westminster', 'Easton', 'Salisbury', 'Port Tobacco', 'Rockville'] },
  DE: { name: 'Delaware', side: 'e', bloc: 'union', seeds: [[-75.5, 39.0]], capital: ['Dover', -75.52, 39.16], towns: ['Wilmington', 'Lewes', 'Georgetown', 'New Castle'] },
  PA: { name: 'Pennsylvania', side: 'e', bloc: 'union', north: true, seeds: [[-77.5, 40.2], [-79.9, 40.4], [-75.6, 40.2]], capital: ['Harrisburg', -76.88, 40.27],
    towns: ['Philadelphia', 'Pittsburgh', 'Gettysburg', 'Chambersburg', 'Lancaster', 'York', 'Reading', 'Carlisle', 'Altoona', 'Johnstown', 'Bedford', 'Uniontown'] },
  NJ: { name: 'New Jersey', side: 'e', bloc: 'union', north: true, seeds: [[-74.6, 40.0], [-74.9, 39.4]], capital: ['Trenton', -74.76, 40.22], towns: ['Camden', 'Cape May', 'Princeton', 'Burlington', 'Bridgeton', 'Newark'] },
  OH: { name: 'Ohio', side: 'e', bloc: 'union', north: true, seeds: [[-82.8, 39.9], [-81.4, 39.4], [-84.2, 39.4]], capital: ['Columbus', -82.99, 39.96],
    towns: ['Cincinnati', 'Dayton', 'Chillicothe', 'Marietta', 'Zanesville', 'Portsmouth', 'Gallipolis', 'Lancaster', 'Steubenville', 'Hamilton'] },
  IN: { name: 'Indiana', side: 'e', bloc: 'union', north: true, seeds: [[-86.3, 39.6], [-86.9, 38.4]], capital: ['Indianapolis', -86.16, 39.77],
    towns: ['Evansville', 'New Albany', 'Madison', 'Terre Haute', 'Vincennes', 'Bloomington', 'Jeffersonville', 'Columbus', 'Corydon', 'Lawrenceburg'] },
  IL: { name: 'Illinois', side: 'e', bloc: 'union', north: true, seeds: [[-89.2, 39.8], [-89.0, 38.2], [-88.6, 37.3]], capital: ['Springfield', -89.65, 39.8],
    towns: ['Cairo', 'Alton', 'Belleville', 'Carbondale', 'Mound City', 'Shawneetown', 'Centralia', 'Quincy', 'Jacksonville', 'Decatur'] },
  KS: { name: 'Kansas', side: 'w', bloc: 'union', seeds: [[-97.5, 38.5], [-95.5, 38.6], [-100.5, 38.5]], capital: ['Topeka', -95.68, 39.05],
    towns: ['Lawrence', 'Leavenworth', 'Fort Scott', 'Council Grove', 'Emporia', 'Humboldt', 'Fort Larned', 'Fort Riley', 'Osawatomie', 'Baxter Springs', 'Wichita', 'Fort Dodge'] },
  CO: { name: 'Colorado Territory', side: 'w', bloc: 'union', seeds: [[-104.6, 38.6], [-107.0, 38.4]], capital: ['Denver City', -104.99, 39.74], towns: ['Pueblo', 'Bent\'s Fort', 'Trinidad', 'Canon City', 'Fort Lyon', 'Colorado City'] },
  // the Apache-Cherokee Alliance: Indian Territory and Apacheria (New Mexico and Arizona)
  IT: { name: 'Indian Territory', side: 'w', bloc: 'alliance', seeds: [[-96.6, 35.4], [-95.2, 35.9], [-98.6, 35.3], [-96.4, 34.3], [-101.0, 36.6]], capital: ['Tahlequah', -94.97, 35.91],
    towns: ['Fort Gibson', 'Park Hill', 'Webbers Falls', 'Boggy Depot', 'Tishomingo', 'Fort Washita', 'Doaksville', 'Skullyville', 'Fort Arbuckle', 'Fort Cobb', 'Honey Springs', 'Okmulgee', 'Wewoka', 'Chouteau', 'Fort Towson', 'Antelope Hills', 'Round Mountain', 'Cabin Creek'] },
  NM: { name: 'Apacheria', side: 'w', bloc: 'alliance', seeds: [[-106.0, 34.5], [-108.5, 33.0], [-106.5, 32.3], [-105.0, 36.0], [-109.6, 34.3], [-104.3, 33.5]], capital: ['Apache Pass', -109.45, 32.15],
    towns: ['Mesilla', 'Santa Fe', 'Albuquerque', 'Socorro', 'Las Vegas', 'Taos', 'Fort Craig', 'Fort Stanton', 'Fort Sumner', 'Pinos Altos', 'Tularosa', 'Doña Ana', 'Fort Union', 'Los Lunas', 'Cubero', 'Fort Bowie', 'Dragoon Springs', 'Mogollon', 'Black Range', 'Sacramento Mountains'] },
  MX: { name: 'Mexico', side: 'w', bloc: 'foreign', seeds: [], capital: null, towns: [] },
};
export const CSA = Object.keys(STATES).filter(k => STATES[k].bloc === 'csa');

// ---- coast: everything south and east of this line is sea (Gulf of Mexico and the Atlantic) ----
const COAST = [[-97.15, 25.9], [-97.35, 26.8], [-97.2, 27.7], [-96.6, 28.3], [-95.6, 28.75], [-94.8, 29.3], [-93.8, 29.72], [-92.6, 29.6], [-91.6, 29.45],
  [-90.9, 29.2], [-90.2, 29.1], [-89.4, 28.95], [-89.2, 29.3], [-89.5, 29.75], [-89.6, 30.18], [-89.0, 30.38], [-88.4, 30.36], [-88.05, 30.45], [-87.6, 30.3],
  [-87.2, 30.35], [-86.5, 30.4], [-85.7, 30.1], [-85.3, 29.7], [-84.8, 29.75], [-84.3, 30.05], [-83.8, 29.9], [-83.4, 29.6], [-83.0, 29.1], [-82.8, 28.5], [-82.7, 27.9],
  [-82.5, 27.3], [-82.1, 26.7], [-81.75, 26.2], [-81.3, 25.6], [-80.9, 25.15], [-80.4, 25.25], [-80.1, 25.9], [-80.05, 26.7], [-80.3, 27.5], [-80.6, 28.4], [-81.0, 29.2],
  [-81.3, 29.9], [-81.4, 30.6], [-81.3, 31.3], [-81.1, 32.0], [-80.6, 32.4], [-79.9, 32.75], [-79.3, 33.2], [-78.9, 33.65], [-78.4, 33.85], [-77.9, 33.9], [-77.7, 34.3],
  [-77.0, 34.65], [-76.5, 34.7], [-76.0, 35.05], [-75.5, 35.25], [-75.6, 35.8], [-75.9, 36.6], [-76.2, 36.95], [-76.0, 37.3], [-76.3, 37.9], [-76.2, 38.4], [-76.5, 39.2],
  [-76.0, 39.5], [-75.6, 39.2], [-75.05, 38.6], [-75.05, 38.8], [-74.9, 38.95], [-74.6, 39.3], [-74.1, 39.75], [-74.0, 40.5]];
const SEA = [...COAST, [-60, 40.5], [-60, 18], [-100, 18], [-100, 25.9]];

// rivers: [deep, name, points north/upstream first]. Deep rivers block troops except at fords; the rest are shallow.
export const RIVERS = [
  [true, 'Mississippi', [[-91.4, 40.4], [-90.9, 39.3], [-90.2, 38.6], [-89.5, 37.3], [-89.15, 37.0], [-89.6, 36.5], [-90.0, 35.1], [-90.6, 34.4], [-91.1, 33.6], [-91.05, 32.9],
    [-90.9, 32.35], [-91.4, 31.6], [-91.6, 31.0], [-91.2, 30.45], [-90.6, 30.05], [-90.07, 29.95], [-89.6, 29.6], [-89.2, 29.15]]],
  [true, 'Ohio', [[-80.1, 40.45], [-80.7, 40.0], [-81.7, 39.2], [-82.6, 38.7], [-84.5, 39.1], [-85.8, 38.25], [-87.0, 37.9], [-88.1, 37.5], [-89.15, 37.0]]],
  [false, 'Red', [[-100.0, 34.5], [-97.5, 33.9], [-95.5, 33.8], [-94.0, 33.5], [-93.7, 32.5], [-92.5, 31.3], [-91.65, 31.0]]],
  [false, 'Arkansas', [[-97.4, 37.7], [-96.0, 36.1], [-94.4, 35.4], [-92.3, 34.75], [-91.1, 33.75]]],
  [false, 'Tennessee', [[-83.9, 35.96], [-85.3, 35.05], [-86.5, 34.6], [-87.7, 34.8], [-88.2, 35.0], [-88.0, 36.2], [-88.3, 37.07]]],
  [false, 'Alabama', [[-86.3, 32.4], [-87.2, 32.3], [-87.9, 31.6], [-88.0, 30.75]]],
  [false, 'Rio Grande', [[-106.6, 35.1], [-106.8, 33.5], [-106.4, 31.75], [-104.7, 30.0], [-104.0, 29.4], [-103.2, 29.0], [-102.4, 29.8], [-101.0, 29.4], [-100.3, 28.3], [-99.5, 27.5], [-99.1, 26.5], [-97.7, 26.1], [-97.15, 25.95]]],
  [false, 'Savannah', [[-82.6, 34.4], [-81.9, 33.4], [-81.1, 32.05]]],
  [false, 'Chattahoochee', [[-84.4, 34.2], [-85.15, 33.4], [-84.95, 32.5], [-85.05, 31.6], [-84.9, 30.7]]],
  [false, 'Pearl', [[-89.2, 32.8], [-90.15, 32.3], [-90.0, 31.6], [-89.75, 31.0], [-89.6, 30.2]]],
  [false, 'Cumberland', [[-84.0, 36.8], [-86.8, 36.2], [-87.4, 36.5], [-88.2, 37.1]]],
  [false, 'James', [[-79.9, 37.5], [-78.5, 37.7], [-77.43, 37.53], [-76.3, 37.0]]],
  [false, 'Brazos', [[-99.5, 33.2], [-97.3, 31.6], [-96.4, 30.3], [-95.4, 28.9]]],
];
const MEXICO_LINE = [[-111, 31.33], [-108.2, 31.33], [-108.2, 31.78], [-106.4, 31.75], [-104.7, 30.0], [-104.0, 29.4], [-103.2, 29.0], [-102.4, 29.8], [-101.0, 29.4], [-100.3, 28.3], [-99.5, 27.5], [-99.1, 26.5], [-97.7, 26.1], [-97.15, 25.95]];

// uplands: Appalachian spine, Ozark and Ouachita domes, Edwards Plateau; the land rises west of the 98th meridian
const APPAL = [[-75.2, 41.2], [-77.5, 39.9], [-79.4, 38.4], [-81.0, 37.2], [-82.4, 36.2], [-83.6, 35.5], [-84.6, 34.7], [-85.9, 34.0], [-86.8, 33.6]];
const FALL_LINE = [[-77.3, 38.5], [-77.5, 37.5], [-78.6, 35.8], [-80.0, 34.7], [-81.0, 34.0], [-82.0, 33.47], [-83.6, 32.83], [-85.0, 32.47], [-86.3, 32.38], [-87.6, 33.2], [-88.4, 34.2]];
const DOMES = [[-92.8, 36.1, 1.5, 7], [-94.0, 34.6, 0.9, 5], [-99.0, 30.3, 1.6, 4.5], [-98.5, 34.8, 0.6, 3]];

// ---- helpers ----
function inPoly(x, y, P) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }
export function segDist(x, y, P, scaleX = 1) { // distance from (x, y) to a polyline, in degrees (x scaled by cos lat)
  let best = 1e9, bi = 0, bt = 0;
  for (let i = 0; i < P.length - 1; i++) {
    const ax = P[i][0] * scaleX, ay = P[i][1], bx = P[i + 1][0] * scaleX, by = P[i + 1][1];
    const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x * scaleX - ax) * dx + (y - ay) * dy) / L));
    const ex = ax + dx * t - x * scaleX, ey = ay + dy * t - y; const d = ex * ex + ey * ey;
    if (d < best) { best = d; bi = i; bt = t; }
  }
  return { d: Math.sqrt(best), i: bi, t: bt };
}
export function isSea(lon, lat) { return inPoly(lon, lat, SEA); }
// longitude of a polyline at a latitude (for river banks and borders): the crossing nearest the given longitude
function lonAt(P, lat, near) {
  let best = null;
  for (let i = 0; i < P.length - 1; i++) {
    const [x0, y0] = P[i], [x1, y1] = P[i + 1];
    if ((lat - y0) * (lat - y1) > 0 || y0 === y1) continue;
    const x = x0 + (x1 - x0) * (lat - y0) / (y1 - y0);
    if (best === null || Math.abs(x - near) < Math.abs(best - near)) best = x;
  }
  return best;
}
const MISS = RIVERS[0][2], OHIO = RIVERS[1][2];
export function westOfMiss(lon, lat) {
  if (lat > 40.4) return lon < -91.4;
  if (lat < 29.15) return lon < -89.2;
  const x = lonAt(MISS, lat, lon); return x === null ? lon < -90 : lon < x;
}
function northOfOhio(lon, lat) {
  if (lon > -80.1) return lat > 39.72; // Mason-Dixon line east of Pittsburgh
  if (lon < -89.15) return false;
  // the Ohio's latitude at this longitude (the river runs west-south-west)
  for (let i = 0; i < OHIO.length - 1; i++) { const [x0, y0] = OHIO[i], [x1, y1] = OHIO[i + 1]; if ((lon - x0) * (lon - x1) <= 0 && x0 !== x1) return lat > y0 + (y1 - y0) * (lon - x0) / (x1 - x0); }
  return false;
}
function mexico(lon, lat) {
  if (lat > 31.8) return false;
  for (let i = 0; i < MEXICO_LINE.length - 1; i++) { const [x0, y0] = MEXICO_LINE[i], [x1, y1] = MEXICO_LINE[i + 1]; if ((lon - x0) * (lon - x1) <= 0 && x0 !== x1) { const y = y0 + (y1 - y0) * (lon - x0) / (x1 - x0); return lat < y - (lon > -106.4 ? 0.05 : 0); } }
  return lon < -97.15 && lat < 26;
}
// which state a point lies in: fixed lines where the real border is straight or a river, nearest seed elsewhere
function nearest(lon, lat, keys) {
  const cl = Math.cos(lat * Math.PI / 180); let best = keys[0], bd = 1e9;
  for (const k of keys) for (const [x, y] of (STATES[k].seeds.length ? STATES[k].seeds : [])) { const d = ((x - lon) * cl) ** 2 + (y - lat) ** 2; if (d < bd) { bd = d; best = k; } }
  return best;
}
function interp(T, v) { if (v <= T[0][0]) return T[0][1]; for (let i = 0; i < T.length - 1; i++) if (v <= T[i + 1][0]) { const t = (v - T[i][0]) / (T[i + 1][0] - T[i][0]); return T[i][1] + (T[i + 1][1] - T[i][1]) * t; } return T[T.length - 1][1]; }
const KY_EAST = [[36.6, -83.68], [37.0, -82.9], [37.53, -81.97], [38.0, -82.4], [38.42, -82.6], [39.2, -82.6]];
const TN_EAST = [[35.0, -84.32], [35.6, -83.1], [36.0, -82.2], [36.6, -81.65]];
const GA_WEST = [[31.0, -85.0], [32.0, -85.05], [32.5, -84.95], [33.4, -85.25], [35.0, -85.6]];
const RED = RIVERS[2][2];
function redLat(lon) { for (let i = 0; i < RED.length - 1; i++) { const [x0, y0] = RED[i], [x1, y1] = RED[i + 1]; if ((lon - x0) * (lon - x1) <= 0 && x0 !== x1) return y0 + (y1 - y0) * (lon - x0) / (x1 - x0); } return 33.8; }
export function stateAt(lon, lat) {
  if (mexico(lon, lat)) return 'MX';
  if (westOfMiss(lon, lat)) {
    if (lat > 37.0) return lon > -94.62 ? 'MO' : lon < -102.04 ? 'CO' : 'KS';
    if (lon < -103.04) return lat > 32.0 || lon < -106.6 ? 'NM' : 'TX';
    if (lon < -94.43 || (lon < -94.04 && lat < 33.0)) {
      if (lon > -94.43) return 'TX';
      if (lat > 36.5) return 'IT';
      if (lon < -100.0) return 'TX';
      return lat > redLat(lon) ? 'IT' : 'TX';
    }
    if (lat > 36.5) return 'MO';
    if (lat > 33.0) return 'AR';
    return 'LA';
  }
  if (northOfOhio(lon, lat)) return nearest(lon, lat, ['PA', 'NJ', 'OH', 'IN', 'IL']);
  if (lat > 36.62 || (lat > 36.55 && lon > -81.65)) {
    if (lat > 36.62 && lon < interp(KY_EAST, lat)) return 'KY';
    return nearest(lon, lat, ['VA', 'WV', 'MD', 'DE']);
  }
  if (lat > 35.0) return lon < interp(TN_EAST, lat) ? 'TN' : 'NC';
  if (lon < -88.3) return lat < 31.0 && lon < -89.73 ? 'LA' : 'MS';
  if (lon < interp(GA_WEST, lat)) return lat < 31.0 && lon > -87.6 ? 'FL' : 'AL';
  if (lat < 30.72 && lon < -82.0) return 'FL';
  if (lat < 30.55) return 'FL';
  return nearest(lon, lat, ['GA', 'SC', 'NC']);
}

// elevation (game metres) and biome hints at a point
export function elevAt(lon, lat, n) {
  const cl = Math.cos(lat * Math.PI / 180);
  let h = 2.2;
  const ap = segDist(lon, lat, APPAL, cl).d;
  h += 13 * Math.exp(-((ap / 0.9) ** 2)) * (0.75 + 0.5 * n);
  const fl = segDist(lon, lat, FALL_LINE, cl);
  // piedmont between the fall line and the mountains is rolling upland; the coastal plain is low and flat
  if (lon > -88.4 && lon < -77) { const above = isAbove(lon, lat); if (above) h += 2.2 + 2 * n; else h -= 0.6; }
  for (const [x, y, r, a] of DOMES) { const d = Math.hypot((lon - x) * cl, lat - y); h += a * Math.exp(-((d / r) ** 2)) * (0.7 + 0.6 * n); }
  if (lon < -97.5) h += Math.min(11, (-97.5 - lon) * 1.05);
  if (lon < -104.3) h += 3 + 5 * Math.max(0, n - 0.45) * 4; // Rockies foothills and mesas
  return h;
}
function isAbove(lon, lat) { // north/west of the fall line
  for (let i = 0; i < FALL_LINE.length - 1; i++) {
    const [x0, y0] = FALL_LINE[i], [x1, y1] = FALL_LINE[i + 1];
    if ((lon - x0) * (lon - x1) <= 0 && x0 !== x1) return lat > y0 + (y1 - y0) * (lon - x0) / (x1 - x0);
  }
  return lon < -88.4 ? lat > 34.2 : false;
}
export function biomeAt(lon, lat, st, coastD, riverD, n) {
  if (st === 'MX') return 'desert';
  if (lon < -103) return n > 0.55 ? 'badlands' : 'desert';
  if (lon < -100.5) return lat > 32.5 ? (n > 0.6 ? 'badlands' : 'plains') : (n > 0.5 ? 'badlands' : 'desert');
  if (lon < -97.5) return n > 0.75 ? 'hills' : 'plains';
  if (coastD < 0.45 && lat < 31.4 && lon > -95.5) return 'bayou';
  if (coastD < 0.3 && lon > -81.6) return 'bayou';
  if (lat < 27.4 && lon > -82) return 'bayou';
  // the Mississippi delta and the Atchafalaya: low wet land on both banks
  if (riverD < 0.35 && lat < 33.5 && lon > -92.5 && lon < -89.8) return lat < 31.2 ? 'bayou' : 'lowland';
  if (lat > 32.3 && lat < 35 && lon > -91.1 && lon < -89.8 && !westOfMiss(lon, lat)) return 'lowland'; // the Yazoo delta
  const ap = segDist(lon, lat, APPAL, Math.cos(lat * Math.PI / 180)).d;
  if (ap < 1.0) return n > 0.4 ? 'hills' : 'pine';
  for (const [x, y, r] of DOMES.slice(0, 2)) if (Math.hypot(lon - x, lat - y) < r) return n > 0.45 ? 'hills' : 'pine';
  if (lon > -88.4 && lon < -77 && isAbove(lon, lat)) return n > 0.62 ? 'hills' : n > 0.4 ? 'lowland' : 'pine';
  if (lat > 37 && lon < -94.6) return 'plains';
  if (lon < -95.8) return n > 0.5 ? 'plains' : 'lowland';
  if (lat > 31.8 && lat < 33.3 && lon > -89.2 && lon < -85.5) return n > 0.7 ? 'pine' : 'lowland'; // the Black Belt
  return n > 0.52 ? 'pine' : 'lowland';
}

// ---- map windows ----
// A State map is shaped like its state (same ground area as the old sandbox, 384 x 256 m); a Region map is a tall
// strip of the state and its neighbours (for the north-south railroad); the Nation map runs coast to desert (east-west).
export const SIZES = {
  state: { name: 'State', desc: 'Your state alone. Rival plantation owners and the Robber Barons.' },
  region: { name: 'Region', W: 448, H: 576, desc: 'Your state and its neighbours, north to south. Adds Outsiders from other states.' },
  nation: { name: 'Nation', W: 896, H: 448, desc: 'The Atlantic to the western deserts. Adds the Union and the Apache-Cherokee Alliance.' },
};
const snap = (v) => Math.max(160, Math.round(v / 16) * 16);
export function windowFor(size, stKey) {
  const S = STATES[stKey] || STATES.MS;
  if (size === 'nation') {
    // fixed: the whole South from the Atlantic to Apacheria, the border states and the edge of the North
    const W = 896, H = 448, lat0 = 26.6, lat1 = 40.4, k = H / (lat1 - lat0), cl = Math.cos(33.5 * Math.PI / 180), lonW = W / (k * cl);
    const lonE = -74.6;
    return { W, H, lon0: lonE - lonW, lon1: lonE, lat0, lat1, k, cl };
  }
  const [bx0, bx1, by0, by1] = S.box;
  const cx = (bx0 + bx1) / 2, cy0 = (by0 + by1) / 2;
  const cl = Math.cos(cy0 * Math.PI / 180);
  if (size === 'region') {
    const W = 448, H = 576, latH = 10.5, k = H / latH, lonW = W / (k * cl);
    // as little sea as possible: start a little south of the state, but never put the state off-centre by more than half
    const lat0 = Math.max(25.0, Math.min(by0 - 1.6, cy0 - latH / 2));
    return { W, H, lon0: cx - lonW / 2, lon1: cx + lonW / 2, lat0, lat1: lat0 + latH, k, cl };
  }
  // state: the state's bounding box plus a margin, scaled to the old sandbox's ground area
  const m = 1.1, bw = (bx1 - bx0) * cl * m, bh = (by1 - by0) * m;
  const aspect = Math.min(2.2, Math.max(0.6, bw / bh)), A = 384 * 256;
  const W = snap(Math.sqrt(A * aspect)), H = snap(A / W);
  const k = Math.min(W / bw, H / bh), lonW = W / (k * cl), latH = H / k;
  return { W, H, lon0: cx - lonW / 2, lon1: cx + lonW / 2, lat0: cy0 - latH / 2, lat1: cy0 + latH / 2, k, cl };
}
export const toWorld = (G, lon, lat) => [(lon - G.lon0) * G.k * G.cl, (G.lat1 - lat) * G.k];
export const toGeo = (G, x, z) => [G.lon0 + x / (G.k * G.cl), G.lat1 - z / G.k];
// real towns of the period with rough coordinates [name, lon, lat], so each region takes the name of a place inside it
export const TOWNS = {
  MS: [['Vicksburg', -90.88, 32.35], ['Natchez', -91.40, 31.56], ['Corinth', -88.52, 34.93], ['Holly Springs', -89.45, 34.77], ['Oxford', -89.52, 34.37], ['Grenada', -89.81, 33.77], ['Columbus', -88.43, 33.50], ['Meridian', -88.70, 32.36], ['Biloxi', -88.89, 30.40], ['Pascagoula', -88.56, 30.37], ['Yazoo City', -90.41, 32.86], ['Greenville', -91.06, 33.41], ['Port Gibson', -90.98, 31.96], ['Woodville', -91.30, 31.10], ['Brandon', -89.99, 32.27], ['Canton', -90.04, 32.61], ['Kosciusko', -89.59, 33.06], ['Aberdeen', -88.54, 33.83], ['Okolona', -88.76, 34.00], ['Iuka', -88.19, 34.81], ['Brookhaven', -90.44, 31.58], ['Raymond', -90.42, 32.26], ['Liberty', -90.81, 31.16], ['Paulding', -89.03, 32.03], ['Philadelphia', -89.12, 32.77], ['Carrollton', -89.92, 33.51], ['Macon', -88.56, 33.11], ['Starkville', -88.82, 33.45], ['Pontotoc', -89.00, 34.25], ['Ripley', -88.95, 34.73], ['Hernando', -89.99, 34.82], ['Friars Point', -90.64, 34.37], ['Lexington', -90.05, 33.11], ['Shubuta', -88.70, 31.86], ['Monticello', -90.11, 31.55], ['Augusta', -88.98, 31.20], ['Columbia', -89.84, 31.25], ['Ellisville', -89.20, 31.60], ['Winona', -89.73, 33.48], ['Bolivar Landing', -91.0, 33.9]],
  AL: [['Mobile', -88.04, 30.69], ['Selma', -87.02, 32.41], ['Tuscaloosa', -87.57, 33.21], ['Huntsville', -86.59, 34.73], ['Florence', -87.68, 34.80], ['Decatur', -86.98, 34.61], ['Talladega', -86.10, 33.44], ['Eufaula', -85.15, 31.89], ['Greensboro', -87.60, 32.70], ['Demopolis', -87.84, 32.52], ['Gainesville', -88.16, 32.82], ['Jacksonville', -85.76, 33.81], ['Gadsden', -86.01, 34.01], ['Athens', -86.97, 34.80], ['Tuskegee', -85.69, 32.42], ['Opelika', -85.38, 32.65], ['Wetumpka', -86.21, 32.54], ['Claiborne', -87.52, 31.55], ['Cahaba', -87.10, 32.32], ['Marion', -87.32, 32.63], ['Livingston', -88.19, 32.58], ['Troy', -85.97, 31.81], ['Abbeville', -85.25, 31.57], ['Blakely', -87.88, 30.74], ['Elyton', -86.86, 33.50], ['Guntersville', -86.29, 34.36], ['Tuscumbia', -87.70, 34.73], ['Greenville', -86.62, 31.83], ['Union Springs', -85.72, 32.14], ['Brewton', -87.07, 31.10], ['Dothan', -85.39, 31.22], ['Jasper', -87.28, 33.83], ['Centre', -85.68, 34.15], ['Butler', -88.22, 32.09]],
  GA: [['Savannah', -81.10, 32.08], ['Augusta', -81.97, 33.47], ['Macon', -83.63, 32.84], ['Columbus', -84.99, 32.46], ['Atlanta', -84.39, 33.75], ['Athens', -83.38, 33.96], ['Rome', -85.16, 34.26], ['Dalton', -84.97, 34.77], ['Albany', -84.16, 31.58], ['Americus', -84.23, 32.07], ['Thomasville', -83.98, 30.84], ['Valdosta', -83.28, 30.83], ['Brunswick', -81.49, 31.15], ['Darien', -81.43, 31.37], ['Waynesboro', -82.02, 33.09], ['Louisville', -82.41, 33.00], ['Sparta', -82.98, 33.28], ['Washington', -82.74, 33.74], ['Marietta', -84.55, 33.95], ['Griffin', -84.26, 33.25], ['LaGrange', -85.03, 33.04], ['Newnan', -84.80, 33.38], ['Cuthbert', -84.79, 31.77], ['Bainbridge', -84.58, 30.90], ['Hawkinsville', -83.47, 32.28], ['Dublin', -82.90, 32.54], ['Swainsboro', -82.33, 32.60], ['Statesboro', -81.78, 32.45], ['Elberton', -82.87, 34.11], ['Madison', -83.47, 33.60], ['Eatonton', -83.39, 33.33], ['Forsyth', -83.94, 33.03], ['Perry', -83.73, 32.46], ['Ringgold', -85.11, 34.92], ['Blairsville', -83.96, 34.88], ['Clarkesville', -83.52, 34.61], ['Waycross', -82.35, 31.21], ['Fort Gaines', -85.05, 31.61]],
  FL: [['Pensacola', -87.22, 30.42], ['Jacksonville', -81.66, 30.33], ['St. Augustine', -81.31, 29.90], ['Fernandina', -81.46, 30.67], ['Tampa', -82.46, 27.95], ['Apalachicola', -84.98, 29.73], ['Cedar Key', -83.03, 29.14], ['Gainesville', -82.32, 29.65], ['Ocala', -82.14, 29.19], ['Palatka', -81.64, 29.65], ['Quincy', -84.58, 30.59], ['Marianna', -85.23, 30.77], ['Madison', -83.41, 30.47], ['Monticello', -83.87, 30.55], ['Lake City', -82.64, 30.19], ['Newnansville', -82.42, 29.80], ['Enterprise', -81.25, 28.87], ['Fort Myers', -81.87, 26.64], ['Fort Pierce', -80.33, 27.45], ['Milton', -87.04, 30.63], ['St. Marks', -84.21, 30.16], ['Brooksville', -82.39, 28.56], ['Micanopy', -82.28, 29.50], ['Fort Meade', -81.80, 27.75], ['Mellonville', -81.27, 28.80], ['Key Largo', -80.43, 25.10], ['Fort Dallas', -80.19, 25.77], ['Fort Lauderdale', -80.14, 26.12]],
  SC: [['Charleston', -79.93, 32.78], ['Beaufort', -80.67, 32.43], ['Georgetown', -79.29, 33.38], ['Greenville', -82.39, 34.85], ['Spartanburg', -81.93, 34.95], ['Camden', -80.61, 34.25], ['Cheraw', -79.88, 34.70], ['Orangeburg', -80.86, 33.49], ['Aiken', -81.72, 33.56], ['Abbeville', -82.38, 34.18], ['Anderson', -82.65, 34.50], ['Pendleton', -82.78, 34.65], ['Sumter', -80.34, 33.92], ['Florence', -79.76, 34.20], ['Marion', -79.40, 34.18], ['Darlington', -79.88, 34.30], ['Lancaster', -80.77, 34.72], ['Chester', -81.21, 34.70], ['Yorkville', -81.24, 34.99], ['Union', -81.62, 34.72], ['Newberry', -81.62, 34.27], ['Edgefield', -81.93, 33.79], ['Barnwell', -81.36, 33.24], ['Walterboro', -80.67, 32.90], ['Kingstree', -79.83, 33.67], ['Conwayboro', -79.05, 33.84], ['Laurens', -82.01, 34.50], ['Walhalla', -83.06, 34.76]],
  NC: [['Wilmington', -77.94, 34.23], ['New Bern', -77.04, 35.11], ['Fayetteville', -78.88, 35.05], ['Charlotte', -80.84, 35.23], ['Salisbury', -80.47, 35.67], ['Greensboro', -79.79, 36.07], ['Asheville', -82.55, 35.60], ['Hillsborough', -79.10, 36.08], ['Goldsboro', -77.99, 35.38], ['Tarboro', -77.54, 35.90], ['Edenton', -76.61, 36.06], ['Elizabeth City', -76.25, 36.30], ['Beaufort', -76.66, 34.72], ['Washington', -77.05, 35.55], ['Plymouth', -76.75, 35.87], ['Kinston', -77.58, 35.26], ['Smithfield', -78.34, 35.51], ['Lumberton', -79.01, 34.62], ['Wadesboro', -80.08, 34.97], ['Morganton', -81.68, 35.75], ['Statesville', -80.89, 35.78], ['Lincolnton', -81.25, 35.47], ['Rutherfordton', -81.96, 35.37], ['Murphy', -84.03, 35.09], ['Boone', -81.67, 36.22], ['Wilkesboro', -81.16, 36.15], ['Danbury', -80.21, 36.41], ['Oxford', -78.59, 36.31], ['Warrenton', -78.16, 36.40], ['Halifax', -77.59, 36.33], ['Waynesville', -82.99, 35.49], ['Franklin', -83.38, 35.18], ['Whiteville', -78.70, 34.34], ['Hatteras', -75.69, 35.22]],
  TN: [['Memphis', -90.05, 35.15], ['Knoxville', -83.92, 35.96], ['Chattanooga', -85.31, 35.05], ['Murfreesboro', -86.39, 35.85], ['Franklin', -86.87, 35.93], ['Columbia', -87.04, 35.62], ['Clarksville', -87.36, 36.53], ['Jackson', -88.81, 35.61], ['Shelbyville', -86.46, 35.48], ['Pulaski', -87.03, 35.20], ['Fayetteville', -86.57, 35.15], ['Tullahoma', -86.21, 35.36], ['McMinnville', -85.77, 35.68], ['Sparta', -85.46, 35.93], ['Cleveland', -84.88, 35.16], ['Athens', -84.59, 35.44], ['Greeneville', -82.83, 36.16], ['Jonesborough', -82.47, 36.29], ['Bristol', -82.19, 36.60], ['Kingsport', -82.56, 36.55], ['Morristown', -83.29, 36.21], ['Gallatin', -86.45, 36.39], ['Lebanon', -86.29, 36.21], ['Paris', -88.33, 36.30], ['Dover', -87.84, 36.49], ['Savannah', -88.25, 35.22], ['Bolivar', -88.99, 35.26], ['Covington', -89.65, 35.56], ['Union City', -89.06, 36.42], ['Trenton', -88.94, 35.98], ['Lawrenceburg', -87.33, 35.24], ['Winchester', -86.11, 35.19], ['Crossville', -85.03, 35.95], ['Jamestown', -84.93, 36.43], ['Huntingdon', -88.43, 36.00], ['Dyersburg', -89.39, 36.03]],
  VA: [['Petersburg', -77.40, 37.23], ['Norfolk', -76.29, 36.85], ['Lynchburg', -79.14, 37.41], ['Fredericksburg', -77.46, 38.30], ['Alexandria', -77.05, 38.80], ['Winchester', -78.16, 39.19], ['Charlottesville', -78.48, 38.03], ['Staunton', -79.07, 38.15], ['Lexington', -79.44, 37.78], ['Danville', -79.40, 36.59], ['Williamsburg', -76.71, 37.27], ['Yorktown', -76.51, 37.24], ['Suffolk', -76.58, 36.73], ['Portsmouth', -76.30, 36.84], ['Hampton', -76.35, 37.03], ['Culpeper', -77.99, 38.47], ['Manassas', -77.48, 38.75], ['Warrenton', -77.80, 38.71], ['Leesburg', -77.56, 39.12], ['Harrisonburg', -78.87, 38.45], ['Abingdon', -81.98, 36.71], ['Wytheville', -81.08, 36.95], ['Christiansburg', -80.41, 37.13], ['Salem', -80.05, 37.29], ['Farmville', -78.39, 37.30], ['Appomattox', -78.80, 37.36], ['Halifax', -78.93, 36.77], ['Bedford', -79.52, 37.33], ['Orange', -78.11, 38.25], ['Gordonsville', -78.19, 38.14], ['Tappahannock', -76.86, 37.92], ['Accomac', -75.67, 37.72], ['Big Stone Gap', -82.78, 36.87], ['Lewisburg', -80.45, 37.80], ['Martinsville', -79.87, 36.69], ['Emporia', -77.54, 36.69]],
  LA: [['New Orleans', -90.07, 29.95], ['Shreveport', -93.75, 32.53], ['Alexandria', -92.45, 31.31], ['Natchitoches', -93.09, 31.76], ['Opelousas', -92.08, 30.53], ['Lafayette', -92.02, 30.22], ['St. Martinville', -91.83, 30.13], ['New Iberia', -91.82, 30.00], ['Thibodaux', -90.82, 29.80], ['Houma', -90.72, 29.60], ['Donaldsonville', -90.99, 30.10], ['Plaquemine', -91.23, 30.29], ['Monroe', -92.12, 32.51], ['Minden', -93.29, 32.62], ['Homer', -93.06, 32.79], ['Mansfield', -93.70, 32.04], ['Lake Charles', -93.22, 30.23], ['Franklin', -91.51, 29.80], ['Clinton', -91.01, 30.87], ['Amite', -90.51, 30.73], ['Covington', -90.10, 30.48], ['Port Hudson', -91.27, 30.69], ['Harrisonburg', -91.83, 31.77], ['Vidalia', -91.43, 31.57], ['Lake Providence', -91.17, 32.81], ['Marksville', -92.07, 31.13], ['Abbeville', -92.13, 29.97], ['Breaux Bridge', -91.90, 30.27], ['Leesville', -93.26, 31.14], ['Many', -93.48, 31.57], ['Bastrop', -91.87, 32.78], ['Winnfield', -92.64, 31.93]],
  AR: [['Fort Smith', -94.40, 35.39], ['Fayetteville', -94.16, 36.06], ['Helena', -90.59, 34.53], ['Pine Bluff', -92.00, 34.23], ['Camden', -92.83, 33.58], ['Washington', -93.68, 33.77], ['Batesville', -91.64, 35.77], ['Van Buren', -94.35, 35.44], ['Arkadelphia', -93.05, 34.12], ['Hot Springs', -93.06, 34.50], ['Searcy', -91.74, 35.25], ['Jacksonport', -91.30, 35.64], ['Monticello', -91.79, 33.63], ['Clarksville', -93.47, 35.47], ['Dardanelle', -93.16, 35.22], ['Bentonville', -94.21, 36.37], ['Pocahontas', -90.97, 36.26], ['El Dorado', -92.67, 33.21], ['Magnolia', -93.24, 33.27], ['Lewisburg', -92.75, 35.15], ['Des Arc', -91.50, 34.98], ['Augusta', -91.36, 35.28], ['Napoleon', -91.17, 33.79], ['Arkansas Post', -91.35, 34.02], ['Yellville', -92.68, 36.23], ['Mountain Home', -92.39, 36.34], ['Harrison', -93.11, 36.23], ['Lake Village', -91.28, 33.33], ['Wittsburg', -90.70, 35.30]],
  TX: [['Galveston', -94.80, 29.30], ['Houston', -95.37, 29.76], ['San Antonio', -98.49, 29.42], ['Dallas', -96.80, 32.78], ['Nacogdoches', -94.66, 31.60], ['Jefferson', -94.35, 32.76], ['Marshall', -94.37, 32.54], ['Tyler', -95.30, 32.35], ['Waco', -97.15, 31.55], ['Fort Worth', -97.33, 32.75], ['Corpus Christi', -97.40, 27.80], ['Brownsville', -97.50, 25.90], ['Laredo', -99.51, 27.51], ['Victoria', -97.00, 28.81], ['Goliad', -97.39, 28.67], ['Gonzales', -97.45, 29.50], ['Seguin', -97.96, 29.57], ['New Braunfels', -98.12, 29.70], ['Fredericksburg', -98.87, 30.27], ['Brenham', -96.40, 30.17], ['Huntsville', -95.55, 30.72], ['Crockett', -95.46, 31.32], ['Clarksville', -95.06, 33.61], ['Paris', -95.56, 33.66], ['Sherman', -96.61, 33.64], ['Palestine', -95.63, 31.76], ['Indianola', -96.50, 28.53], ['Beaumont', -94.10, 30.08], ['El Paso', -106.49, 31.76], ['Fort Davis', -103.89, 30.59], ['San Augustine', -94.11, 31.53], ['Columbus', -96.54, 29.71], ['Belton', -97.46, 31.06], ['Weatherford', -97.80, 32.76], ['Fort Belknap', -98.74, 33.15], ['Fort Concho', -100.43, 31.46], ['Uvalde', -99.79, 29.21], ['Eagle Pass', -100.50, 28.71], ['Rio Grande City', -98.82, 26.38], ['Matagorda', -95.97, 28.69], ['Fort Stockton', -102.88, 30.89], ['Fort Phantom Hill', -99.67, 32.64], ['Fort Chadbourne', -100.25, 32.03], ['Fort McKavett', -100.11, 30.83], ['Fort Griffin', -99.22, 32.93], ['Tascosa', -102.07, 35.52], ['Adobe Walls', -101.43, 35.89], ['Fort Elliott', -100.40, 35.47], ['Lubbock Springs', -101.85, 33.58], ['Horsehead Crossing', -102.16, 31.25], ['Fort Lancaster', -101.69, 30.67], ['Presidio', -104.37, 29.56], ['Ysleta', -106.31, 31.69], ['Fort Bliss', -106.43, 31.81]],
  KY: [['Louisville', -85.76, 38.25], ['Lexington', -84.50, 38.04], ['Bowling Green', -86.44, 36.99], ['Paducah', -88.60, 37.08], ['Covington', -84.51, 39.08], ['Maysville', -83.74, 38.64], ['Danville', -84.77, 37.65], ['Hopkinsville', -87.49, 36.87], ['Owensboro', -87.11, 37.77], ['Glasgow', -85.91, 37.00], ['Somerset', -84.60, 37.09], ['Richmond', -84.29, 37.75], ['Perryville', -84.95, 37.65], ['Mill Springs', -84.79, 36.93], ['Columbus', -89.10, 36.76], ['Henderson', -87.59, 37.84], ['Pikeville', -82.52, 37.48], ['London', -84.08, 37.13], ['Barbourville', -83.89, 36.87]],
  MO: [['St. Louis', -90.20, 38.63], ['Springfield', -93.30, 37.21], ['Cape Girardeau', -89.52, 37.31], ['Rolla', -91.77, 37.95], ['Ironton', -90.63, 37.60], ['New Madrid', -89.53, 36.59], ['Sedalia', -93.23, 38.70], ['Boonville', -92.74, 38.97], ['Lexington', -93.88, 39.18], ['Independence', -94.42, 39.09], ['Neosho', -94.37, 36.87], ['Carthage', -94.31, 37.18], ['Pilot Knob', -90.64, 37.62], ['Ste. Genevieve', -90.04, 37.98], ['Hermann', -91.44, 38.70], ['Warrensburg', -93.74, 38.76], ['Poplar Bluff', -90.39, 36.76], ['West Plains', -91.85, 36.73], ['Houston', -91.96, 37.33], ['Hannibal', -91.36, 39.71], ['Kansas City', -94.58, 39.10]],
  WV: [['Charleston', -81.63, 38.35], ['Parkersburg', -81.56, 39.27], ['Clarksburg', -80.34, 39.28], ['Grafton', -80.02, 39.34], ['Martinsburg', -77.96, 39.46], ['Harpers Ferry', -77.73, 39.32], ['Beverly', -79.88, 38.84], ['Philippi', -80.04, 39.15], ['Morgantown', -79.96, 39.63], ['Point Pleasant', -82.14, 38.84], ['Romney', -78.76, 39.34], ['Summersville', -80.85, 38.28], ['Elkins', -79.85, 38.93]],
  MD: [['Baltimore', -76.61, 39.29], ['Frederick', -77.41, 39.41], ['Hagerstown', -77.72, 39.64], ['Cumberland', -78.76, 39.65], ['Sharpsburg', -77.75, 39.46], ['Westminster', -76.99, 39.58], ['Easton', -76.08, 38.77], ['Salisbury', -75.60, 38.36], ['Port Tobacco', -77.02, 38.51], ['Rockville', -77.15, 39.08], ['Leonardtown', -76.64, 38.29], ['Elkton', -75.83, 39.61]],
  DE: [['Wilmington', -75.55, 39.75], ['Lewes', -75.14, 38.77], ['Georgetown', -75.39, 38.69], ['New Castle', -75.57, 39.66], ['Smyrna', -75.60, 39.30]],
  PA: [['Philadelphia', -75.16, 39.95], ['Pittsburgh', -79.99, 40.44], ['Gettysburg', -77.23, 39.83], ['Chambersburg', -77.66, 39.94], ['Lancaster', -76.31, 40.04], ['York', -76.73, 39.96], ['Reading', -75.93, 40.34], ['Carlisle', -77.19, 40.20], ['Altoona', -78.39, 40.52], ['Johnstown', -78.92, 40.33], ['Bedford', -78.50, 40.02], ['Uniontown', -79.72, 39.90], ['Waynesburg', -80.18, 39.90], ['West Chester', -75.61, 39.96]],
  NJ: [['Camden', -75.12, 39.93], ['Cape May', -74.91, 38.94], ['Princeton', -74.66, 40.35], ['Burlington', -74.86, 40.07], ['Bridgeton', -75.23, 39.43], ['Salem', -75.47, 39.57], ['Mays Landing', -74.73, 39.45], ['Toms River', -74.20, 39.95], ['Freehold', -74.27, 40.26]],
  OH: [['Cincinnati', -84.51, 39.10], ['Dayton', -84.19, 39.76], ['Chillicothe', -82.98, 39.33], ['Marietta', -81.45, 39.42], ['Zanesville', -82.01, 39.94], ['Portsmouth', -82.99, 38.73], ['Gallipolis', -82.20, 38.81], ['Lancaster', -82.60, 39.71], ['Steubenville', -80.63, 40.36], ['Hamilton', -84.56, 39.40], ['Athens', -82.10, 39.33], ['Ironton', -82.68, 38.54], ['Springfield', -83.81, 39.92], ['Cambridge', -81.59, 40.03]],
  IN: [['Evansville', -87.56, 37.97], ['New Albany', -85.82, 38.29], ['Madison', -85.38, 38.74], ['Terre Haute', -87.41, 39.47], ['Vincennes', -87.53, 38.68], ['Bloomington', -86.53, 39.17], ['Jeffersonville', -85.74, 38.28], ['Columbus', -85.92, 39.20], ['Corydon', -86.12, 38.21], ['Lawrenceburg', -84.85, 39.09], ['Richmond', -84.89, 39.83], ['Jasper', -86.93, 38.39], ['Tell City', -86.77, 37.95]],
  IL: [['Cairo', -89.18, 37.01], ['Alton', -90.18, 38.89], ['Belleville', -89.98, 38.52], ['Carbondale', -89.22, 37.73], ['Mound City', -89.16, 37.09], ['Shawneetown', -88.19, 37.70], ['Centralia', -89.13, 38.53], ['Quincy', -91.41, 39.94], ['Jacksonville', -90.23, 39.73], ['Decatur', -88.95, 39.84], ['Vandalia', -89.09, 38.96], ['Mount Vernon', -88.90, 38.32], ['Effingham', -88.54, 39.12], ['Olney', -88.09, 38.73], ['Charleston', -88.18, 39.50]],
  KS: [['Lawrence', -95.24, 38.97], ['Leavenworth', -94.92, 39.31], ['Fort Scott', -94.71, 37.84], ['Council Grove', -96.49, 38.66], ['Emporia', -96.18, 38.40], ['Humboldt', -95.44, 37.81], ['Fort Larned', -99.22, 38.18], ['Fort Riley', -96.81, 39.06], ['Osawatomie', -94.95, 38.50], ['Baxter Springs', -94.74, 37.02], ['Wichita', -97.34, 37.69], ['Fort Dodge', -99.97, 37.73], ['Fort Hays', -99.33, 38.87], ['Salina', -97.61, 38.84], ['Abilene', -97.21, 38.92], ['Fort Zarah', -98.74, 38.36]],
  CO: [['Pueblo', -104.61, 38.25], ['Bent\'s Fort', -103.43, 38.04], ['Trinidad', -104.50, 37.17], ['Canon City', -105.24, 38.44], ['Fort Lyon', -103.08, 38.09], ['Colorado City', -104.87, 38.85], ['Fort Garland', -105.43, 37.42], ['Conejos', -106.02, 37.09], ['Fort Wise', -103.10, 38.10]],
  IT: [['Fort Gibson', -95.25, 35.80], ['Park Hill', -94.96, 35.86], ['Webbers Falls', -95.13, 35.51], ['Boggy Depot', -96.33, 34.37], ['Tishomingo', -96.68, 34.24], ['Fort Washita', -96.53, 34.10], ['Doaksville', -95.54, 34.04], ['Skullyville', -94.57, 35.21], ['Fort Arbuckle', -97.24, 34.53], ['Fort Cobb', -98.44, 35.10], ['Honey Springs', -95.52, 35.55], ['Okmulgee', -95.97, 35.62], ['Wewoka', -96.49, 35.16], ['Chouteau', -95.34, 36.19], ['Fort Towson', -95.27, 34.03], ['Antelope Hills', -99.90, 35.90], ['Round Mountain', -96.72, 36.07], ['Cabin Creek', -95.17, 36.62], ['Camp Supply', -99.57, 36.43], ['Anadarko', -98.25, 35.07], ['Wichita Agency', -98.25, 35.07], ['Tulsey Town', -95.99, 36.15], ['Black Kettle\'s Camp', -99.67, 35.62], ['Cimarron Crossing', -97.40, 36.10]],
  NM: [['Mesilla', -106.80, 32.27], ['Santa Fe', -105.94, 35.69], ['Albuquerque', -106.65, 35.08], ['Socorro', -106.89, 34.06], ['Las Vegas', -105.22, 35.59], ['Taos', -105.57, 36.41], ['Fort Craig', -106.99, 33.64], ['Fort Stanton', -105.57, 33.50], ['Fort Sumner', -104.24, 34.47], ['Pinos Altos', -108.22, 32.86], ['Tularosa', -106.02, 33.07], ['Fort Union', -105.02, 35.91], ['Los Lunas', -106.73, 34.81], ['Cubero', -107.51, 35.09], ['Fort Bowie', -109.43, 32.15], ['Dragoon Springs', -110.03, 31.97], ['Mogollon', -108.79, 33.39], ['Black Range', -107.80, 33.10], ['Sacramento Mountains', -105.70, 32.85], ['Ojo Caliente', -107.60, 33.60], ['Cooke\'s Spring', -107.70, 32.50], ['Bosque Redondo', -104.20, 34.40], ['Fort Wingate', -108.55, 35.48], ['Zuni', -108.85, 35.07], ['White Mountains', -109.50, 33.80], ['Canyon de Chelly', -109.45, 36.13]],
};
