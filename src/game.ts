import { TownCare } from './towncare';
import { Choices, type Choice } from './choices';
import { Errands } from './errands';
import { openGarageMenu } from './garageui';
import { ValleyLife } from './valleylife';
import { CountryLife } from './countrylife';
import { AnimalPlay } from './farmplay';
import { Explore } from './explore';
import { CountryEvents } from './countryevents';
import { Residents } from './residents';
import { Camping } from './camping';
import { MineWork } from './minework';
import { RegionJobs } from './regionjobs';
import { Sky } from './sky';
import { IsleAdventure } from './isleadventure';
import { DesertRace } from './desertrace';
import { Trade } from './trade';
import { RegionWeather, type RegionWx } from './regionweather';
import { SnowRide } from './snowride';
import { CountryAtmos } from './countryatmos';
import { StreetRacket } from './racket';
import { CityEvents } from './cityevents';
import { Occupants } from './occupants';
import { BusLine } from './busline';
import { Towing } from './towing';
import { WindowFolk } from './windowfolk';
import { LifeEvents } from './lifeevents';
import * as THREE from 'three';
import { AudioEngine } from './audio';
import { NightBugs } from './nightbugs';
import { Outskirts } from './outskirts';
import { Negotiation } from './negotiate';
import { SeasonDecor } from './seasondecor';
import { Beacon } from './beacon';
import { Collectibles } from './collectibles';
import { StoryManager, type StorySave } from './story';
import { TrafficBrain, roadBlocks } from './ai';
import type { CameraRig, Followable } from './cameraRig';
import type { Environment } from './environment';
import { MeshBuilder, makeRng, paletteMaterial } from './geo';
import { GigManager } from './gigs';
import { Navigator, type Route } from './nav';
import { Pickups } from './pickups';
import { Helicopter } from './heli';
import { Interiors, type Room } from './interiors';
import { RoofDash } from './roofdash';
import { PoliceFire } from './policefire';
import { RangeGig } from './range';
import { SideQuests } from './sidequests';
import { Progress, type ProgressSave } from './tracker';
import { Shops } from './shops';
import { todayKey } from './progress';
import { Climber } from './climb';
import { StreetLife } from './street';
import { EventBus } from './events';
import { Crime } from './crime';
import { Hideouts } from './hideouts';
import { Police, POLICE_PAY } from './police';
import { Gangs } from './gangs';
import { EmergencyJob } from './emergency';
import { Fires } from './fires';
import { TownLife } from './townlife';
import { ShopProps } from './shopprops';
import { ShopStaff } from './shopstaff';
import { Thieves } from './thieves';
import { Factions } from './factions';
import { Insides } from './insides';
import { Clock } from './clock';
import { Completion } from './completion';
import { Riots } from './riots';
import { Crossfire } from './crossfire';
import { CarController } from './carController';
import { Witnesses } from './witness';
import { TruckHeist } from './truckheist';
import { Crew } from './crew';
import { Chaos } from './chaos';
import { Gear } from './gear';
import { Bag } from './bag';
import { Escapes } from './escapes';
import { Phone } from './phone';
import { Director } from './director';
import { Challenge } from './challenge';
import { DailyRun } from './dailyrun';
import { Juice } from './juice';
import { Indicators } from './indicators';
import { Barricades } from './barricades';
import { currentMode, currentDifficulty, currentSlot, slotSaveKey, DIFFS, type GameMode } from './mode';
import { Sandbox } from './sandbox';
import { Dialogue } from './dialogue';
import { StoryBeats } from './storybeats';
import { Tips } from './tips';
import { Onboard } from './onboard';
import { Kits } from './kits';
import { Pet } from './pet';
import { Incidents } from './incidents';
import { FoodTruck } from './foodtruck';
import { PhotoJobs } from './photojobs';
import { Locks } from './locks';
import { Cases } from './cases';
import { Stunts } from './stunts';
import { Bosses } from './bosses';
import { Book } from './book';
import { Gifts } from './gifts';
import { Today } from './today';
import { HomeDecor } from './homedecor';
import { AvatarLibrary, MODEL_FILES } from './avatars';
import { loadWeaponModels, WEAPON_MODELS } from './weaponmodels';
import { loadPropModels, PROP_KEYS } from './propmodels';
import { VehicleLibrary, VEHICLE_FILES, FIRST_WAVE } from './vehiclemodels';
import { FriendStories } from './friendstories';
import { NightMarket } from './nightmarket';
import { Trophies } from './trophies';
import { StreetVoices } from './streetvoices';
import { Progression, GUN_STAGE } from './progression';
import { STORY_EXTRA } from './story';
import { SAVE_VERSION, migrateSave } from './saveMigrate';
import { JOBS } from './jobs';
import { Reputation, AREA_NAMES } from './reputation';
import { Npcs } from './npcs';
import { Townsfolk } from './townsfolk';
import { Society } from './society';
import { Skills } from './skills';
import { Buddy } from './buddy';
import { Medics } from './medics';
import { Districts } from './districts';
import { Sitters } from './sitters';
import { Machines } from './machines';
import { TrafficLights } from './lights';
import { News } from './news';
import { TaxiJob } from './taxi';
import { StreetRace } from './race';
import { DeliveryJob } from './delivery';
import { Animals } from './animals';
import { Festival } from './festival';
import { CommunityDay } from './communityday';
import { MorningPaper } from './morningpaper';
import { Accident } from './accident';
import { Busker } from './busker';
import { StreetShops } from './streetshops';
import { CityWorks } from './cityworks';
import { Transit } from './transit';
import { Fishing } from './fishing';
import { settings } from './settings';
import { Mood } from './mood';
import { Loadout, SLOTS, isGun, weaponIndex, type LoadoutSave } from './loadout';
import { GUN_ORDER, GUNS, Guns, type GunDef, type GunId } from './guns';
import { MAX_LEVEL, NEONS, PAINTS, UP_KEYS, emptyBody, emptyCar, fineFor, resprayCost, type BodyProgress, type CarProgress } from './upgrades';
import type { Blip, GarageModel, Hud } from './hud';
import type { Input } from './input';
import { bi, t, tf } from './i18n';
import { Humans, Role, type HumanCtx, type HumanHooks } from './humans';
import { St } from './combat';
import { Popups, SlashTrail } from './effects';
import type { Props } from './props';
import { CIVILIAN_COLORS, CIVILIAN_KINDS, PLAYER_ROSTER, STATS, VehicleFactory, type VehicleKind } from './vehicle';
import { GameVehicle, type AIMode, type VehicleEvents } from './vehicles';
import type { Vfx } from './vfx';
import type { CircleCollider, World } from './world';
import { rand01 } from './rng';
import { ZombieGame } from './zombie/core';
import { adReady, watchAd } from './ads';
import { currentZKind } from './mode';

export const SAVE_KEY = slotSaveKey(currentSlot());
interface SaveData { loadout?: LoadoutSave; cash: number; unlocked: VehicleKind[]; selected: VehicleKind; story?: StorySave; collected?: number[]; cars?: Record<string, CarProgress>; body?: BodyProgress; guns?: GunId[]; ammo?: Partial<Record<GunId, number>>; gunUp?: Partial<Record<GunId, [number, number]>>; mag?: Partial<Record<GunId, number>>; baton?: boolean; outfit?: number; street?: { books?: number; hair?: number; visits?: Record<string, number>; safe?: Record<string, number> }; flags?: Record<string, number>; bank?: number; homes?: number[]; raceBest?: number[]; turf?: number[]; friends?: Record<string, number>; bat?: boolean; storyV?: number; beats?: string[]; tips?: string[]; seenCars?: string[]; fstory?: Record<string, number>; clues?: string[]; stamps?: number; buddyGear?: number; ending?: string; gear?: Record<string, number>; survivalBest?: number; daily?: { day: string; best: number; paid: boolean }; v?: number; hour?: number; milestone?: number; rep?: Record<string, number>; skills?: Record<string, number>; buddy?: boolean; login?: { day: string; streak: number }; progress?: ProgressSave }
export type EarnSrc = 'props' | 'stars' | 'gigs' | 'story' | 'police' | 'other';

// Heat needed for 1..5 stars. Raised so a few smashed props don't instantly bring the whole police force.
const STAR_HEAT = [30, 90, 170, 270, 400];

interface Roadblock {
  x: number; z: number; mesh: THREE.Mesh; box: { minX: number; maxX: number; minZ: number; maxZ: number }; cars: GameVehicle[];
  /** Spike strip laid ahead of the barricade (4+ stars). */
  strip?: { mesh: THREE.Mesh; x: number; z: number; dx: number; dz: number; half: number; used: boolean };
}

export interface GameDeps {
  scene: THREE.Scene;
  world: World;
  props: Props;
  vfx: Vfx;
  hud: Hud;
  input: Input;
  env: Environment;
  cameraRig: CameraRig;
}

/** Owns the simulation: vehicles, AI, wanted level, combos, gigs, garage and persistence. */
export class Game {
  readonly scene: THREE.Scene;
  readonly world: World;
  readonly props: Props;
  readonly vfx: Vfx;
  readonly hud: Hud;
  readonly input: Input;
  readonly env: Environment;
  readonly cameraRig: CameraRig;
  /** The vehicle models (the cars and the scooter the player drives), loaded in the background. */
  readonly vehicleLibrary = new VehicleLibrary();
  readonly audio = new AudioEngine();
  readonly humans: Humans;
  readonly popups = new Popups();
  /** A short scripted look at something: the camera goes from one spot to another while you stand still. */
  shot: { from: THREE.Vector3; to: THREE.Vector3; look: THREE.Vector3; t: number; dur: number } | null = null;
  playShot(from: THREE.Vector3, to: THREE.Vector3, look: THREE.Vector3, dur: number): void {
    if (this.state !== 'play' || this.dialogue.active) return;
    this.shot = { from, to, look, t: 0, dur };
    this.setDialogOpen(true);
    document.body.classList.add('cine');
  }
  private updateShot(dt: number): void {
    const s = this.shot;
    if (!s) return;
    s.t += dt;
    if (s.t < s.dur && this.state === 'dialog') return;
    this.shot = null;
    this.setDialogOpen(false);
    document.body.classList.remove('cine');
  }
  townCare!: TownCare;
  readonly slash = new SlashTrail();
  readonly gigs: GigManager;
  readonly story: StoryManager;
  readonly pickups: Pickups;
  readonly guns: Guns;
  readonly interiors: Interiors;
  readonly roofDash: RoofDash;
  readonly policeFire: PoliceFire;
  readonly range: RangeGig;
  readonly shops: Shops;
  readonly medics: Medics;
  /** Resolves when every model (people, weapons, vehicles) has been fetched, or has failed (the opening screen waits for it). */
  readonly modelsLoaded: Promise<void>;
  modelsDone = false;
  private peopleLibrary!: AvatarLibrary;
  private weaponsLoaded = 0;
  private propsLoaded = 0;
  /** How much of the models has arrived, 0 to 1 (for the loading bar). */
  get loadProgress(): number {
    if (this.modelsDone) return 1;
    const total = Object.keys(MODEL_FILES).length + Object.keys(WEAPON_MODELS).length + FIRST_WAVE.size + PROP_KEYS.length;
    return Math.min(0.99, (this.peopleLibrary.data.size + this.weaponsLoaded + [...FIRST_WAVE].filter((k) => this.vehicleLibrary.data.has(k)).length + this.propsLoaded) / total);
  }
  /** The part of the models still arriving, by name (English, Korean): for the loading bar. */
  loadPart(): [string, string] {
    if (this.peopleLibrary.data.size < Object.keys(MODEL_FILES).length) return ['people', '사람들'];
    if (this.weaponsLoaded < Object.keys(WEAPON_MODELS).length) return ['weapons', '무기'];
    if ([...FIRST_WAVE].some((k) => !this.vehicleLibrary.data.has(k))) return ['cars', '자동차'];
    return ['props', '거리 소품'];
  }
  readonly districts: Districts;
  readonly sitters: Sitters;
  machines!: Machines;
  lights!: TrafficLights;
  news!: News;
  taxi!: TaxiJob;
  race!: StreetRace;
  delivery!: DeliveryJob;
  animals!: Animals;
  festival!: Festival;
  communityDay!: CommunityDay;
  morningPaper!: MorningPaper;
  favours!: CommunityDay;
  accident!: Accident;
  busker!: Busker;
  streetShops!: StreetShops;
  life!: LifeEvents;
  racket!: StreetRacket;
  cityEvents!: CityEvents;
  occupants!: Occupants;
  busLine!: BusLine;
  towing!: Towing;
  windowFolk!: WindowFolk;
  nightBugs!: NightBugs;
  outskirts: Outskirts | null = null;
  negotiation!: Negotiation;
  seasonDecor!: SeasonDecor;
  errands!: Errands;
  valley!: ValleyLife;
  countrylife!: CountryLife;
  animalPlay!: AnimalPlay;
  explore!: Explore;
  countryEvents!: CountryEvents;
  residents!: Residents;
  camping!: Camping;
  mineWork!: MineWork;
  regionJobs!: RegionJobs;
  sky!: Sky;
  isleAdventure!: IsleAdventure;
  desertRace!: DesertRace;
  trade!: Trade;
  regionWeather!: RegionWeather;
  /** What the regional weather asks of the sky (read by main.ts), and the global weather before any regional override. */
  regionWx: RegionWx = { look: null, kind: null };
  rawWeather = 'clear';
  snow!: SnowRide;
  atmos!: CountryAtmos;
  cityWorks!: CityWorks;
  gangs!: Gangs;
  paramedic!: EmergencyJob;
  firefighter!: EmergencyJob;
  patrol!: EmergencyJob;
  fires!: Fires;
  townlife!: TownLife;
  shopprops!: ShopProps;
  shopstaff!: ShopStaff;
  thieves!: Thieves;
  factions!: Factions;
  readonly insides = new Insides(this);
  readonly choices = new Choices();
  clock!: Clock;
  completion!: Completion;
  riots!: Riots;
  crossfire!: Crossfire;
  witnesses!: Witnesses;
  truckHeist!: TruckHeist;
  crew!: Crew;
  chaos!: Chaos;
  gear!: Gear;
  loadout!: Loadout;
  bag!: Bag;
  escapes!: Escapes;
  phone!: Phone;
  director!: Director;
  challenge!: Challenge;
  daily!: DailyRun;
  juice!: Juice;
  indicators!: Indicators;
  barricades!: Barricades;
  /** story, sandbox or classic (see mode.ts). */
  readonly mode: GameMode = currentMode();
  sandbox!: Sandbox;
  dialogue!: Dialogue;
  beats!: StoryBeats;
  tips!: Tips;
  onboard!: Onboard;
  kits!: Kits;
  pet!: Pet;
  incidents!: Incidents;
  foodTruck!: FoodTruck;
  photojobs!: PhotoJobs;
  locks!: Locks;
  cases!: Cases;
  stunts!: Stunts;
  bosses!: Bosses;
  book!: Book;
  gifts!: Gifts;
  /** Set by main: opens the stats panel (where the collection book lives). */
  openStats: (() => void) | null = null;
  today!: Today;
  homeDecor!: HomeDecor;
  friendStories!: FriendStories;
  market!: NightMarket;
  trophies!: Trophies;
  /** The current weather (the page sets it every frame): rain and storms pay delivery drivers more. */
  weatherKind = 'clear';
  voices!: StreetVoices;
  progression!: Progression;
  /** A story game with no save yet: it starts on foot with almost nothing. */
  private freshStory = false;
  /** The page gives the sandbox's phone entries a way to change the weather and the time of day. */
  sandboxHooks: { weather: () => string; time: () => string; night: () => void } | null = null;
  /** Slow motion while the quick wheel is open (1 = normal). */
  timeScale = 1;
  /** A short slow-motion beat (used when a story fight breaks out). `slowUntil` is on the page clock. */
  slowUntil = 0;
  slowMo(seconds: number): void { this.slowUntil = performance.now() + seconds * 1000; }
  private slowCool = 0;
  /** Number of cinematic slow-motion beats triggered by blasts and final blows (for tests). */
  beats2 = 0;
  /** A big blast close to you, or the blow that drops a cop: a short slow-motion beat (not more than one every few seconds). */
  cinematic(seconds: number): void {
    const now = performance.now();
    if (now < this.slowCool || this.dialogue.active) return;
    this.slowCool = now + 7000; this.beats2++; this.slowMo(seconds);
  }
  reputation!: Reputation;
  npcs!: Npcs;
  townsfolk!: Townsfolk;
  society!: Society;
  skills!: Skills;
  buddy!: Buddy;
  transit!: Transit;
  fishing!: Fishing;
  /** A storm has cut the power: windows, signs and street lamps go dark for a while. */
  blackout = false;
  readonly sideQuests: SideQuests;
  readonly progress: Progress;
  readonly mood: Mood;
  /** The shop the player is inside (null on the street). While inside, the city is frozen and unseen. */
  inside: Room | null = null;
  ret = { x: 0, z: 0, h: 0 };
  fading = false;
  /** Ladders and rooftops (see climb.ts). */
  climber!: Climber;
  street!: StreetLife;
  /** Everything that happens in the city is announced here (see events.ts). */
  readonly bus = new EventBus();
  crime!: Crime;
  /** Garages and houses: where you can hide (see hideouts.ts). */
  readonly hideouts: Hideouts = new Hideouts(this);
  /** The police fleet and the bounty hunter (see police.ts). */
  readonly police: Police = new Police(this);
  get hunter(): GameVehicle | null { return this.police.hunter; }
  set hunter(v: GameVehicle | null) { this.police.hunter = v; }
  /** How many outfits there are. */
  get outfitCount(): number { return Game.OUTFITS.length; }
  private get climb(): Climber['state'] { return this.climber.state; }
  readonly heli = new Helicopter();
  private heliTimer = 0;
  /** Road route to the story goal (refreshed a few times a second) and the goal itself. */
  route: Route | null = null;
  goal: { x: number; z: number; label: string; prop?: boolean } | null = null;
  nav = new Navigator();
  private routeT = 0;
  readonly collectibles: Collectibles;
  smashTotal = 0;

  vehicles: GameVehicle[] = [];
  driving: GameVehicle | null = null;
  onFoot = false;
  state: 'play' | 'garage' | 'busted' | 'wrecked' | 'wasted' | 'dialog' = 'play';
  damageTotal = 0;
  hitStop = 0;
  trafficTarget = 14;
  useBlob = false;

  rng = makeRng(99);
  save: SaveData;
  saveDirty = false;
  saveTimer = 0;
  cash = 0;

  // wanted
  private heat = 0;
  /** Seconds since the last crime: the police do not give up while it is fresh. */
  crimeT = 0;
  stars = 0;
  unseen = 0;
  private minHeat = 0;
  private bustTimer = 0;
  private stateTimer = 0;
  roadblockTimer = 6;
  roadblocks: Roadblock[] = [];
  private heatCooldown = 0;
  private survivalAcc = 0;

  // combo
  private comboCount = 0;
  private comboTimer = 0;
  /** Seconds of careful driving in town since the last crash, hit or smash (a minute earns a safe-driving bonus). */
  cleanDriveT = 0;
  /** Today's driving, for the evening scoreboard: metres driven in town, crashes, and traffic offences. */
  driveStats = { dist: 0, crashes: 0, offences: 0, lastCrash: -9 };

  // on foot
  private foot = { position: new THREE.Vector3(), heading: 0, lateralSpeed: 0, forwardSpeed: 0, speed: 0, nitroActive: false, camScale: 1, foot: true, sprinting: false };
  private copCars: { x: number; z: number }[] = [];
  private assaultCooldown = 0;
  private dustAcc = 0;
  garageLock = false;
  private garageBeacons: Beacon[] = [];
  time = 0;
  private blipPool: (Blip & { x: number; z: number })[] = [];
  blipCount = 0;
  blips: Blip[] = [];

  private events: VehicleEvents;
  /** The outbreak modes: they run the frame themselves (null in the other modes). */
  zombie: ZombieGame | null = null;
  /** Set by main.ts: change the sky without saving it as the player's choice. */
  skyHooks?: { time: (t: 'noon' | 'sunset' | 'night') => void; weather: (w: 'clear' | 'fog' | 'rain' | 'storm') => void };

  constructor(d: GameDeps) {
    this.scene = d.scene; this.world = d.world; this.props = d.props; this.vfx = d.vfx;
    this.hud = d.hud; this.input = d.input; this.env = d.env; this.cameraRig = d.cameraRig;
    this.mode = currentMode();
    const outbreak = this.mode === 'zombie';
    this.humans = new Humans(d.world, this.humanHooks(), outbreak ? 40 : 0, outbreak ? 8 : 0);
    // the people's own models replace the box figures once they have loaded (public/models, see avatars.ts)
    const people = new AvatarLibrary();
    this.peopleLibrary = people;
    const loads = [
      people.loadAll('./models/', () => this.humans.renderer.setLibrary(people)),
      loadWeaponModels('./models/', (geo) => { this.weaponsLoaded = geo.size; this.humans.renderer.setWeaponModels(geo); }),
    ];
    loads.push(loadPropModels('./models/', (geo, mat, far) => { this.propsLoaded = geo.size; this.props.setModels(geo, mat, far); }).then(() => undefined));
    VehicleFactory.library = this.vehicleLibrary;
    loads.push(this.vehicleLibrary.loadAll('./models/vehicles/', () => { for (const v of this.vehicles) v.reskin(); }));
    this.modelsLoaded = Promise.all(loads).then(() => { this.modelsDone = true; this.weaponsLoaded = Math.max(this.weaponsLoaded, 0); });
    this.scene.add(this.humans.group, this.popups.group, this.slash.mesh);
    this.gigs = new GigManager(this, this.scene);

    for (let i = 0; i < 80; i++) this.blipPool.push({ x: 0, z: 0, color: '#fff' });

    this.save = this.loadSave();
    this.cash = this.save.cash;
    this.hud.setCash(this.cash);
    this.applyBody();

    this.collectibles = new Collectibles(d.world.landmarks.collectibles, this.save.collected ?? []);
    this.scene.add(this.collectibles.group);
    this.hud.setCollectibles(this.collectibles.count, this.collectibles.total);
    this.story = new StoryManager(this, this.scene, this.save.story);
    this.townCare = new TownCare(this);
    this.scene.add(this.townCare.group);
    this.pickups = new Pickups(d.world, makeRng(2024));
    if (this.mode === 'story') this.pickups.cashRespawn = 240;
    this.scene.add(this.pickups.group);
    if (this.mode === 'story') {
      // in the story the pistol is bought and its ammunition runs out, and the first cars cost money
      GUNS.pistol.infinite = false; GUNS.pistol.price = 400; GUNS.pistol.packPrice = 40;
      STATS.sedan.price = 600; STATS.sports.price = 2500; // (stealing is easy: buying is a shortcut, upgrades are where the money goes)
    }
    this.guns = new Guns(this, this.save.guns ?? [], this.save.ammo ?? {}, this.save.gunUp ?? {}, this.save.mag ?? {});
    this.humans.batOwned = this.save.bat !== false;
    this.humans.unlockedBaton = this.save.baton === true;
    this.scene.add(this.guns.group);
    this.loadout = new Loadout(this, this.save.loadout);
    this.humans.carried = (w) => this.loadout.carried(w);
    this.humans.onSlotKey = (n) => this.loadout.key(n);
    this.heli.attach(this.scene);
    this.interiors = new Interiors(d.world, this.scene);
    this.interiors.onShutter = () => this.audio.shutter();
    this.machines = new Machines(this);
    this.news = new News(this);
    this.taxi = new TaxiJob(this);
    this.race = new StreetRace(this);
    this.delivery = new DeliveryJob(this);
    this.animals = new Animals(this);
    this.festival = new Festival(this);
    this.communityDay = new CommunityDay(this);
    this.morningPaper = new MorningPaper(this);
    this.favours = new CommunityDay(this, 'favour');
    this.accident = new Accident(this);
    this.busker = new Busker(this);
    this.streetShops = new StreetShops(this);
    this.life = new LifeEvents(this);
    this.racket = new StreetRacket(this);
    this.cityEvents = new CityEvents(this);
    this.occupants = new Occupants(this);
    this.busLine = new BusLine(this);
    this.towing = new Towing(this);
    this.windowFolk = new WindowFolk(this);
    this.nightBugs = new NightBugs(this);
    if (d.world.out) this.outskirts = new Outskirts(this, d.world.out);
    this.negotiation = new Negotiation(this);
    this.seasonDecor = new SeasonDecor(this);
    this.errands = new Errands(this);
    this.valley = new ValleyLife(this);
    this.countrylife = new CountryLife(this);
    this.animalPlay = new AnimalPlay(this);
    this.explore = new Explore(this);
    this.countryEvents = new CountryEvents(this);
    this.residents = new Residents(this);
    this.camping = new Camping(this);
    this.mineWork = new MineWork(this);
    this.regionJobs = new RegionJobs(this);
    this.sky = new Sky(this);
    this.isleAdventure = new IsleAdventure(this);
    this.desertRace = new DesertRace(this);
    this.trade = new Trade(this);
    this.regionWeather = new RegionWeather(this);
    this.snow = new SnowRide(this);
    this.atmos = new CountryAtmos(this);
    this.cityWorks = new CityWorks(this);
    this.gangs = new Gangs(this);
    this.clock = new Clock(this, this.save.hour);
    this.completion = new Completion(this);
    this.riots = new Riots(this);
    this.crossfire = new Crossfire(this);
    this.witnesses = new Witnesses(this);
    this.crew = new Crew(this);
    this.chaos = new Chaos(this);
    this.truckHeist = new TruckHeist(this);
    this.gear = new Gear(this);
    this.bag = new Bag(this);
    this.escapes = new Escapes(this);
    this.phone = new Phone(this);
    this.director = new Director(this);
    this.challenge = new Challenge(this);
    this.daily = new DailyRun(this);
    this.juice = new Juice(this);
    this.indicators = new Indicators(this);
    this.barricades = new Barricades(this);
    this.sandbox = new Sandbox(this);
    this.dialogue = new Dialogue(this);
    this.beats = new StoryBeats(this);
    this.tips = new Tips(this);
    this.onboard = new Onboard(this);
    this.kits = new Kits(this);
    this.pet = new Pet(this);
    this.incidents = new Incidents(this);
    this.foodTruck = new FoodTruck(this);
    this.photojobs = new PhotoJobs(this);
    this.locks = new Locks(this);
    this.cases = new Cases(this);
    this.stunts = new Stunts(this);
    this.bosses = new Bosses(this);
    this.book = new Book(this);
    this.gifts = new Gifts(this);
    this.today = new Today(this);
    this.homeDecor = new HomeDecor(this);
    this.friendStories = new FriendStories(this);
    this.market = new NightMarket(this);
    this.trophies = new Trophies(this);
    this.voices = new StreetVoices(this);
    this.progression = new Progression(this);
    if (this.mode === 'sandbox' || this.mode === 'zombie') { this.noSave = true; this.story.done = true; }
    this.fires = new Fires(this);
    this.thieves = new Thieves(this);
    this.factions = new Factions(this);
    this.paramedic = new EmergencyJob(this, JOBS.paramedic);
    this.firefighter = new EmergencyJob(this, JOBS.firefighter);
    this.patrol = new EmergencyJob(this, JOBS.patrol);
    this.reputation = new Reputation(this);
    this.npcs = new Npcs(this);
    this.townsfolk = new Townsfolk(this);
    this.society = new Society(this);
    this.townlife = new TownLife(this);
    this.shopprops = new ShopProps(this);
    this.shopstaff = new ShopStaff(this);
    this.skills = new Skills(this);
    this.buddy = new Buddy(this);
    this.transit = new Transit(this);
    this.fishing = new Fishing(this);
    this.lights = new TrafficLights();
    this.scene.add(this.lights.group);
    {
      const gr = this.interiors.rooms.find((r) => r.id === 'garage');
      if (gr) gr.doors = this.world.garages.map((g) => g.door ?? { x: g.x, z: g.z, h: 0 });
      this.hideouts.refreshHomeDoors();
    }
    this.roofDash = new RoofDash(this);
    this.policeFire = new PoliceFire(this);
    this.range = new RangeGig(this);
    this.shops = new Shops(this);
    this.climber = new Climber(this);
    this.street = new StreetLife(this);
    this.crime = new Crime(this);
    this.medics = new Medics(this);
    this.districts = new Districts(this);
    this.sitters = new Sitters(this);
    // a shot or a blast somewhere: the strollers a little way off stop and look that way
    this.bus.on('gunshot', (e) => { this.humans.gather(e.x, e.z, 14, 55, 5); });
    this.bus.on('explosion', (e) => { this.humans.gather(e.x, e.z, 22, 80, 8); if (Math.hypot(e.x - this.focusX, e.z - this.focusZ) < 28) this.cinematic(0.55); });
    this.sideQuests = new SideQuests(this);
    this.progress = new Progress(this.save.progress, (m) => this.hud.toast(m, 3600), (n) => { const v = this.scaled(n, 0.06); this.cash += v; this.hud.setCash(this.cash); this.saveDirty = true; this.audio.cash(); return v; }, () => { this.saveDirty = true; }, () => !this.sideOpen);
    this.progress.incomeMul = (id) => { const r = this.interiors?.rooms.find((q) => q.id === id); if (r && this.society?.shopShut(r)) return 0; return r?.street && this.streetShops?.employee(id) ? 1.25 : 1; };
    this.mood = new Mood(this);
    this.applyOutfit(this.save.outfit ?? 0);
    this.applyHair(this.save.street?.hair ?? 0);
    this.humans.guns = this.guns.flags();

    for (const g of this.world.garages) {
      const b = new Beacon(0x3dff8a, 6);
      b.setPosition(g.x, g.z);
      this.scene.add(b.group);
      this.garageBeacons.push(b);
    }

    this.events = {
      onImpact: (v, s) => this.onImpact(v, s),
      onSmash: (v, c, vx, vz, sp) => this.onSmash(v, c, vx, vz, sp),
      onLand: (v, dist) => { if (v === this.driving && dist > 8) { if (dist >= 12) this.stunts.landed(dist); else this.hud.toast(tf('ui.toast.jump', { n: Math.round(dist) })); } },
    };

    if (this.mode === 'zombie') {
      // the outbreak: no traffic, on foot; the mode itself clears the townsfolk and sets its scene (zombie/core.ts)
      this.driving = null; this.onFoot = true;
      this.humans.setPlayerActive(true, this.world.spawn.x, this.world.spawn.z, this.world.spawn.heading);
      this.zombie = new ZombieGame(this, currentZKind());
      return;
    }
    // civilians and patrols
    for (let i = 0; i < this.trafficTarget; i++) this.spawnTraffic(true);
    if (this.freshStory) {
      // a new story: on foot outside the 24h Motel, no car
      const m = this.interiors.rooms.find((r) => r.id === 'motel');
      const x = m ? m.door.x + Math.cos(m.door.h) * 6 : this.world.spawn.x, z = m ? m.door.z - Math.sin(m.door.h) * 6 : this.world.spawn.z; // (a few metres from Mr. Park, who stands at the door)
      this.driving = null; this.onFoot = true;
      this.humans.setPlayerActive(true, x, z, m ? m.door.h : this.world.spawn.heading);
    } else this.spawnPlayer(this.save.selected, this.world.spawn.x, this.world.spawn.z, this.world.spawn.heading);
  }

  // ------------------------------------------------------------------ persistence
  private lastBak = 0;
  /** The saved text: the save itself, or (when that is missing or not readable) its backup. */
  private readSaveText(): string | null {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) { JSON.parse(raw); return raw; }
    } catch { /* fall through to the backup */ }
    try {
      const bak = localStorage.getItem(SAVE_KEY + '.bak');
      if (bak) { JSON.parse(bak); return bak; }
    } catch { /* no backup either */ }
    return null;
  }

  private loadSave(): SaveData {
    // a new story starts with $50, bare hands and no car; classic keeps the old starting state
    const fallback: SaveData = this.mode === 'story'
      ? { cash: 20, unlocked: [], selected: 'sedan', guns: [], bat: false }
      : { cash: 2000, unlocked: ['sports', 'sedan'], selected: 'sports' };
    // the outbreak modes start with a pistol and a bat and keep their own save
    if (this.mode === 'zombie') return { cash: 0, unlocked: ['sedan'], selected: 'sedan', guns: ['pistol'], bat: true, gear: { donut: 2 } };
    // the sandbox starts rich and fully unlocked, and never reads (or writes) a story slot
    if (this.mode === 'sandbox') {
      const ammo: Partial<Record<GunId, number>> = {};
      for (const g of GUN_ORDER) ammo[g] = 99;
      return { cash: 999999, unlocked: [...PLAYER_ROSTER], selected: 'sports', guns: [...GUN_ORDER], ammo, gear: { smoke: 9, c4: 9, spikes: 9, donut: 9, vest: 9 } };
    }
    try {
      const raw = this.readSaveText();
      if (!raw) { this.freshStory = this.mode === 'story'; return fallback; }
      const s = migrateSave(JSON.parse(raw)) as Partial<SaveData>;
      const unlocked = (s.unlocked ?? []).filter((k): k is VehicleKind => PLAYER_ROSTER.includes(k as VehicleKind));
      for (const k of fallback.unlocked) if (!unlocked.includes(k)) unlocked.push(k);
      const selected = s.selected && unlocked.includes(s.selected) ? s.selected : 'sports';
      const st = s.story;
      const story = st && Number.isFinite(st.ch) && Number.isFinite(st.step) && Number.isFinite(st.prog) ? { ch: st.ch, step: st.step, prog: st.prog } : undefined;
      const collected = Array.isArray(s.collected) ? s.collected.filter((n): n is number => Number.isInteger(n)) : [];
      const cars: Record<string, CarProgress> = {};
      for (const k of PLAYER_ROSTER) {
        const c = s.cars?.[k];
        if (!c) continue;
        const up = Array.isArray(c.up) ? UP_KEYS.map((_, i) => Math.max(0, Math.min(MAX_LEVEL, Math.floor(Number(c.up[i]) || 0)))) : [0, 0, 0, 0];
        cars[k] = { up, paint: PAINTS.includes(c.paint) ? c.paint : 0, neon: NEONS.includes(c.neon) ? c.neon : 0 };
      }
      const b = s.body;
      const lv = (n: unknown) => Math.max(0, Math.min(MAX_LEVEL, Math.floor(Number(n) || 0)));
      const body = b ? { health: lv(b.health), power: lv(b.power), speed: lv(b.speed) } : emptyBody();
      const guns = Array.isArray(s.guns) ? s.guns.filter((g): g is GunId => GUN_ORDER.includes(g as GunId)) : [];
      const ammo: Partial<Record<GunId, number>> = {};
      for (const g of GUN_ORDER) { const n = Number(s.ammo?.[g]); if (Number.isFinite(n) && n > 0) ammo[g] = Math.floor(n); }
      const gunUp: Partial<Record<GunId, [number, number]>> = {};
      for (const g of GUN_ORDER) { const u = s.gunUp?.[g]; if (Array.isArray(u)) gunUp[g] = [Number(u[0]) || 0, Number(u[1]) || 0]; }
      const mag: Partial<Record<GunId, number>> = {};
      for (const g of GUN_ORDER) { const n = s.mag?.[g]; if (typeof n === 'number' && n >= 0) mag[g] = Math.floor(n); }
      const baton = s.baton === true ? true : undefined;
      const outfit = Number.isInteger(s.outfit) ? Number(s.outfit) : 0;
      const bank = typeof s.bank === 'number' && s.bank > 0 ? Math.floor(s.bank) : 0;
      const homes = Array.isArray(s.homes) ? s.homes.filter((n: unknown) => Number.isInteger(n)) as number[] : [];
      const skills: Record<string, number> = {};
      if (s.skills && typeof s.skills === 'object') for (const [k, v] of Object.entries(s.skills)) if (typeof v === 'number' && v >= 0) skills[k] = v;
      const friends: Record<string, number> = {};
      if (s.friends && typeof s.friends === 'object') for (const [k, v] of Object.entries(s.friends)) if (typeof v === 'number' && v > 0) friends[k] = Math.floor(v);
      const gear: Record<string, number> = {};
      if (s.gear && typeof s.gear === 'object') for (const [k, v] of Object.entries(s.gear)) if (typeof v === 'number' && v > 0) gear[k] = Math.min(20, Math.floor(v));
      const rep: Record<string, number> = {};
      if (s.rep && typeof s.rep === 'object') for (const [k, v] of Object.entries(s.rep)) if (typeof v === 'number') rep[k] = Math.max(-100, Math.min(100, v));
      const turf = Array.isArray(s.turf) ? s.turf.filter((n: unknown) => Number.isInteger(n)) as number[] : [];
      const raceBest = Array.isArray(s.raceBest) ? s.raceBest.map((n: unknown) => (typeof n === 'number' && n > 0 ? n : 0)) : [];
      const login = s.login && typeof s.login.day === 'string' ? { day: s.login.day, streak: Number(s.login.streak) || 1 } : undefined;
      const bat = typeof s.bat === 'boolean' ? s.bat : undefined;
      const storyV = Number(s.storyV) >= 4 ? 4 : Number(s.storyV) >= 3 ? 3 : Number(s.storyV) >= 2 ? 2 : undefined;
      const beats = Array.isArray(s.beats) ? s.beats.filter((x: unknown): x is string => typeof x === 'string') : undefined;
      const ending = typeof s.ending === 'string' && ['law', 'fist', 'deal'].includes(s.ending) ? s.ending : undefined;
      const tips = Array.isArray(s.tips) ? s.tips.filter((x: unknown): x is string => typeof x === 'string') : undefined;
      const fstory: Record<string, number> = {};
      if (s.fstory && typeof s.fstory === 'object') for (const [k, v] of Object.entries(s.fstory)) if (typeof v === 'number' && v > 0) fstory[k] = Math.min(3, Math.floor(v));
      const clues = Array.isArray(s.clues) ? s.clues.filter((x: unknown): x is string => typeof x === 'string') : undefined;
      const stamps = Number(s.stamps) > 0 ? Math.floor(Number(s.stamps)) % 4 : undefined;
      const buddyGear = Number(s.buddyGear) > 0 ? Math.min(2, Math.floor(Number(s.buddyGear))) : undefined;
      // the shopping street (books read, hair, visits per shop, shops the thugs were driven away from) and the story's choice flags
      const numMap = (o: unknown): Record<string, number> => { const r: Record<string, number> = {}; if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) if (typeof v === 'number' && Number.isFinite(v) && v > 0) r[k] = Math.floor(v); return r; };
      const sr = s.street as { books?: number; hair?: number; visits?: unknown; safe?: unknown } | undefined;
      const street = sr && typeof sr === 'object' ? { books: Number(sr.books) > 0 ? Math.floor(Number(sr.books)) : undefined, hair: Number(sr.hair) > 0 ? Math.floor(Number(sr.hair)) : undefined, visits: numMap(sr.visits), safe: numMap(sr.safe) } : undefined;
      const flags = s.flags ? numMap(s.flags) : undefined;
      const daily = s.daily && typeof s.daily.day === 'string' ? { day: s.daily.day, best: Math.max(0, Math.floor(Number(s.daily.best) || 0)), paid: !!s.daily.paid } : undefined;
      const loadout = s.loadout && typeof s.loadout === 'object' ? s.loadout : undefined;
      return { loadout, daily, bat, baton, mag, storyV, beats, tips, fstory, clues, stamps, buddyGear, street, flags, ending, cash: typeof s.cash === 'number' ? s.cash : fallback.cash, unlocked, selected, story, collected, cars, body, guns, ammo, gunUp, outfit, bank, homes, raceBest, turf, friends, gear, survivalBest: Number(s.survivalBest) > 0 ? Math.floor(Number(s.survivalBest)) : undefined, rep, skills, login, progress: s.progress, v: s.v ?? SAVE_VERSION, milestone: [25, 50, 75, 100].includes(Number(s.milestone)) ? Number(s.milestone) : undefined, hour: typeof s.hour === 'number' && s.hour >= 0 && s.hour < 24 ? s.hour : undefined };
    } catch {
      this.freshStory = this.mode === 'story';
      return fallback;
    }
  }
  /** Set while the save is being erased so nothing rewrites it before the reload. */
  noSave = false;
  flushSave(): void {
    if (this.noSave) return;
    this.save.cash = Math.round(this.cash);
    this.save.collected = this.collectibles.indices();
    this.save.progress = this.progress.toSave();
    this.save.bat = this.humans.batOwned;
    this.save.baton = this.humans.unlockedBaton;
    this.save.v = Math.max(this.save.v ?? SAVE_VERSION, SAVE_VERSION);
    this.save.hour = Math.round(this.clock.hour * 100) / 100;
    this.save.outfit = this.save.outfit ?? 0;
    this.save.guns = [...this.guns.owned];
    this.save.ammo = { ...this.guns.reserve };
    this.save.gunUp = { ...this.guns.up };
    this.save.mag = { ...this.guns.mag };
    this.save.loadout = { ...this.loadout.sel };
    try {
      const next = JSON.stringify(this.save);
      // keep the previous save as a backup (at most once a minute), so a broken or half-written save can be recovered on the next start
      const nowMs = Date.now();
      if (nowMs - this.lastBak > 60000) {
        const prev = localStorage.getItem(SAVE_KEY);
        if (prev && prev !== next) { localStorage.setItem(SAVE_KEY + '.bak', prev); this.lastBak = nowMs; }
      }
      localStorage.setItem(SAVE_KEY, next);
    } catch { /* ignore */ }
    this.saveDirty = false;
  }

  // ------------------------------------------------------------------ accessors
  get focusX(): number { if (this.inside) return this.ret.x; return this.onFoot || !this.driving ? this.humans.player.x : this.driving.x; }
  get focusZ(): number { if (this.inside) return this.ret.z; return this.onFoot || !this.driving ? this.humans.player.z : this.driving.z; }
  get followable(): Followable { return this.onFoot || !this.driving ? this.foot : this.driving.ctrl; }
  get cashAmount(): number { return this.cash; }

  /** Money earned this session, by source (shown on the pause screen). */
  readonly earned: Record<EarnSrc, number> = { props: 0, stars: 0, gigs: 0, story: 0, police: 0, other: 0 };

  /** Side jobs, street events and everything that is not the story open up once the story's opening is over (always open in the other modes). */
  /** The town's own life (board, calendar, regulars, tips) opens right after the arrival day, a little before the side jobs do. */
  get townOpen(): boolean { return this.mode !== 'story' || this.story.townOpen; }
  get sideOpen(): boolean { return this.mode !== 'story' || this.story.done || this.story.ch >= STORY_EXTRA; }

  /** Until the opening is over the side-job markers stay dark (their beacons are switched off here, the systems themselves do not run). */
  private hideSideBeacons(): void {
    this.gigs.hide(); this.roofDash.hide(); this.range.hide();
  }

  /** The story mode is a climb from nothing: money found on the street, golden stars and the big rewards are a fraction of what they were. (The other modes keep the full amounts.) */
  readonly difficulty = currentDifficulty();
  /** Story-mode money: the base fraction, times the difficulty. The only place the difficulty touches cash. */
  scaled(n: number, factor: number): number { return this.mode === 'story' ? Math.max(1, Math.round(n * factor * DIFFS[this.difficulty].money)) : n; }

  addCash(n: number, src: EarnSrc = 'other'): void {
    if (n > 0) { this.earned[src] += n; this.progress?.add('earned', n); }
    this.cash += n;
    this.saveDirty = true;
    this.hud.setCash(this.cash);
    if (n >= 100) this.audio.cash();
  }

  /** Called by the story when its position changes. */
  saveStory(s: StorySave): void {
    this.save.story = s;
    if (this.mode === 'story') this.save.storyV = 4; // 3: the story starts with the opening and "Smash and Grab"; 4: the main chapters are told on foot, face to face and indoors
    this.saveDirty = true;
  }

  unlockVehicle(kind: VehicleKind): void {
    if (!this.save.unlocked.includes(kind)) { this.save.unlocked.push(kind); this.saveDirty = true; }
  }

  /** Opens / closes a story conversation: the player stops and input is ignored until it ends. */
  setDialogOpen(open: boolean): void {
    if (open && this.state === 'play') {
      this.state = 'dialog';
      if (this.driving) { this.driving.ctrl.vx = this.driving.ctrl.vz = 0; }
    } else if (!open && this.state === 'dialog') this.state = 'play';
  }

  setMinStars(n: number): void {
    this.minHeat = n > 0 ? STAR_HEAT[n - 1] : 0;
    this.addHeat(0);
  }

  // ------------------------------------------------------------------ vehicles
  spawnVehicle(kind: VehicleKind, color: number, x: number, z: number, heading: number, ai: AIMode, full = false): GameVehicle {
    const v = new GameVehicle(kind, color, this.world, this.events, this.scene, ai, full);
    v.ctrl.reset(x, z, heading);
    this.vehicles.push(v);
    return v;
  }

  removeVehicle(v: GameVehicle): void {
    this.occupants?.release(v, this.inCameraView(v.x, v.z));   // (whoever is on board climbs out if you can see it)
    v.remove();
    const i = this.vehicles.indexOf(v);
    if (i >= 0) this.vehicles.splice(i, 1);
  }

  spawnPlayer(kind: VehicleKind, x: number, z: number, heading: number): GameVehicle {
    const v = this.spawnVehicle(kind, this.paintOf(kind), x, z, heading, 'player', true);
    v.owned = true;
    this.applyLook(v);
    this.driving = v;
    this.onFoot = false;
    this.humans.setPlayerActive(false, 0, 0, 0);
    return v;
  }

  private spawnTraffic(initial: boolean): void {
    const px = this.focusX || 0, pz = this.focusZ || 0;
    const p = TrafficBrain.randomPlacement(this.rng, px, pz, initial ? 25 : 90);
    const kind = CIVILIAN_KINDS[Math.floor(this.rng() * CIVILIAN_KINDS.length)];
    const color = kind === 'taxi' ? 0xffc400 : kind === 'bus' ? 0x2f78d6 : CIVILIAN_COLORS[Math.floor(this.rng() * CIVILIAN_COLORS.length)];
    const v = this.spawnVehicle(kind, color, p.x, p.z, p.heading, 'traffic');
    v.traffic = new TrafficBrain(this.rng);
    v.traffic.attach(p);
  }

  private relocate(v: GameVehicle): void {
    const p = TrafficBrain.randomPlacement(this.rng, this.focusX, this.focusZ, 90);
    v.ctrl.reset(p.x, p.z, p.heading);
    v.ctrl.hp = Math.max(v.ctrl.hp, 0.6);
    if (!v.traffic) v.traffic = new TrafficBrain(this.rng);
    v.traffic.attach(p);
  }

  // ------------------------------------------------------------------ events
  nearPlayer(x: number, z: number, r: number): boolean {
    return Math.hypot(x - this.focusX, z - this.focusZ) < r;
  }

  private onImpact(v: GameVehicle, s: number): void {
    const c = v.ctrl;
    this.vfx.emitSparks(c.position.x, 0.8, c.position.z, Math.min(10, 2 + s * 0.4));
    if (v === this.driving) {
      this.cleanDriveT = 0;
      if (s > 6 && this.clock.hour !== this.driveStats.lastCrash) { this.driveStats.crashes++; this.driveStats.lastCrash = this.clock.hour; }
      this.input.rumble(Math.min(1, s / 18), 0.5, 140);
      this.cameraRig.shake(Math.min(0.7, s / 30));
      if (s > 14) this.hitStop = Math.max(this.hitStop, 0.03);
      this.audio.crash(s);
      this.damageTotal += s * 120;
    } else if (this.nearPlayer(c.position.x, c.position.z, 50)) {
      this.audio.crash(s * 0.6);
    }
  }

  private onSmash(v: GameVehicle, c: CircleCollider, vx: number, vz: number, speed: number): void {
    this.smashProp(c, vx, vz, speed, v === this.driving);
  }

  /** Destroy a street prop (by car, kick or bat) and score it. */
  smashProp(c: CircleCollider, vx: number, vz: number, speed: number, byPlayer: boolean): void {
    if (!c.smash || c.dead) return;
    c.dead = true;
    const value = this.props.smash(c.smash, c.x, c.z, vx, vz);
    this.cityWorks.report(c);
    if (!byPlayer) return;
    this.smashTotal++;
    this.cleanDriveT = 0;
    this.reputation.add(c.x, c.z, -0.4);   // the street's own things: the neighbourhood notices
    this.progress.add('smashes');
    this.input.rumble(0.3, 0.7, 90);
    const quest = this.story.onSmash(); // clearing the junk for Donna is the quest: no heat for it
    this.damageTotal += value;
    this.comboCount++;
    this.comboTimer = 4;
    // smashing things earns nothing (it is not a job): the combo only shows how wild you are being
    const mult = Math.min(10, 1 + Math.floor(this.comboCount / 2));
    this.popups.spawn(c.x, 1.8, c.z, mult > 1 ? `x${mult}` : t('pop.smash'), '#ffb347');
    if (!quest) this.minorOffense(3);
    // the feel of it: a short freeze for the big props, a sound that climbs with the combo
    const heavy = c.smash.type === 'bench' || c.smash.type === 'newsstand' || c.smash.type === 'lamp';
    this.hitStop = Math.max(this.hitStop, heavy ? 0.055 : 0.03);
    this.audio.smash(Math.min(1.75, 1 + this.comboCount * 0.05), heavy);
    this.cameraRig.shake(Math.min(0.5, speed / 70) + (heavy ? 0.12 : 0));
  }

  // ------------------------------------------------------------------ wanted
  addHeat(n: number): void {
    if (this.zombie) return; // no police in the outbreak
    if (n > 0 && this.state === 'dialog') return; // nobody is a criminal in the middle of a conversation
    if (n > 0 && this.daily?.noHeat) return; // the daily run's drive and fight never bring the police
    if (n > 0) { this.crimeT = 0; n = Math.max(1, Math.round(n * this.skills.heatMul * (this.society?.heatMul ?? 1) * (this.mode === 'story' ? DIFFS[this.difficulty].heat : 1))); } // stealth takes the edge off
    this.heat = Math.min(400, Math.max(this.heat + n, this.minHeat));
    const prev = this.stars;
    let s = 0;
    for (let i = 0; i < STAR_HEAT.length; i++) if (this.heat >= STAR_HEAT[i]) s = i + 1;
    if (s > prev) {
      if (prev === 0) this.police.spawnTimer = Math.max(this.police.spawnTimer, 3); // first cruiser arrives after a short delay
      this.stars = s;
      this.hud.toast(tf('ui.toast.wanted', { n: s }), 1600);
      this.bus.emit({ type: 'wantedRaised', stars: s });
    }
    this.hud.setWanted(this.stars);
  }

  /** Cool the heat (`amount` off, then multiplied by `factor`) and drop any star it no longer earns. Returns true when that cleared the wanted level. */
  coolHeat(amount: number, factor = 1): boolean {
    if (this.heat <= this.minHeat) return false;
    this.heat = Math.max(this.minHeat, this.heat * factor - amount);
    let st = 0;
    for (let i = 0; i < STAR_HEAT.length; i++) if (this.heat >= STAR_HEAT[i]) st = i + 1;
    if (st < this.stars) {
      this.stars = st;
      this.hud.setWanted(st);
      if (st === 0) { this.clearWanted(); return true; }
    }
    return false;
  }

  clearWanted(): void {
    this.heat = 0;
    this.minHeat = 0;
    this.stars = 0;
    this.unseen = 0;
    this.bustTimer = 0;
    this.hud.setWanted(0);
    this.police.standDown();
  }

  policeVehicles(): GameVehicle[] { return this.police.vehicles(); }

  // ------------------------------------------------------------------ shops (hidden-pocket interiors)
  static OUTFITS: [number, number][] = [[0xd93636, 0x2a4a8a], [0x2fb87a, 0x23262f], [0xf2a73b, 0x3b3b52], [0x8a5cd6, 0x1a1a24], [0x3b82f6, 0xe8e8ee], [0xf4a7b9, 0x445566], [0x111111, 0x111111], [0xffffff, 0x33415c]];
  /** The barber's hair colours (the first is the one the hero starts with: the hair he has is kept until the first haircut). */
  static HAIRS = [0x1a1209, 0x6b4a2b, 0xd9b36a, 0xc0392b, 0x2c3e50, 0xe8e8ee, 0x8a5cd6, 0x2fb87a];
  get hairCount(): number { return Game.HAIRS.length; }
  applyHair(i: number): void {
    if (!i) return;
    const pl = this.humans.player;
    pl.look = { ...pl.look, hair: Game.HAIRS[((i % Game.HAIRS.length) + Game.HAIRS.length) % Game.HAIRS.length] };
    this.humans.renderer.setLook(pl.slot, pl.look);
  }
  applyOutfit(i: number): void {
    const o = Game.OUTFITS[((i % Game.OUTFITS.length) + Game.OUTFITS.length) % Game.OUTFITS.length];
    const pl = this.humans.player;
    pl.look = { ...pl.look, shirt: o[0], pants: o[1] };
    this.humans.renderer.setLook(pl.slot, pl.look);
  }

  fadeThen(cb: () => void): void {
    if (this.fading) return;
    this.fading = true;
    this.hud.fade(() => { cb(); this.fading = false; });
  }

  enterBuilding(room: Room): void { this.insides.enter(room); }
  leaveBuilding(): void { this.insides.leave(); }
  shopClosed(room: Room): boolean { return this.insides.closed(room); }

  /** Inside a shop only you move: the street is frozen far away. */
  /** The camera follows this proxy: keep it on the player (inside a shop the street update that normally does it does not run). */
  syncFoot(): void {
    const pl = this.humans.player, f = this.foot;
    f.position.set(pl.x, pl.y - 0.1, pl.z);
    f.heading = pl.heading; f.forwardSpeed = pl.speed; f.speed = pl.speed; f.sprinting = pl.speed > 6.2;
  }

  /** The police helicopter was hit by a rocket. */
  heliDown(): void {
    const h = this.heli;
    if (!h.active) return;
    this.vfx.emitFire(h.x, h.y, h.z, 30, 2);
    this.vfx.emitSparks(h.x, h.y, h.z, 24);
    this.vfx.emitDebris(h.x, h.y, h.z, 0, 0, 0x1d2a44, 14);
    this.audio.explosion();
    this.cameraRig.shake(0.7);
    this.addCash(POLICE_PAY.heli, 'police');
    this.popups.spawn(h.x, h.y, h.z, bi(`HELICOPTER DOWN +$${POLICE_PAY.heli}`, `헬기 격추 +$${POLICE_PAY.heli}`), '#ffd23a');
    this.addHeat(10);
    h.remove();
    h.cooldown = 45;
  }

  private updateHeli(dt: number): void {
    const h = this.heli;
    if (this.stars >= 5 && this.state === 'play') {
      if (!h.active && h.cooldown <= 0) { this.heliTimer += dt; if (this.heliTimer > 5) { this.heliTimer = 0; h.spawn(this.focusX, this.focusZ); this.hud.toast(bi('Police helicopter inbound!', '경찰 헬기 접근 중!'), 2400); } }
    } else {
      this.heliTimer = 0;
      if (h.active) h.remove();
    }
    h.update(dt, this.focusX, this.focusZ, this.time);
    // the searchlight keeps you "seen": you cannot lose the cops while it is on you
    if (h.active && h.distTo(this.focusX, this.focusZ) < 80) this.unseen = 0;
  }

  /** A barricade across a road segment roughly 115 m ahead of where the player is heading, with two cruisers on the approach side. */
  spawnRoadblock(): void {
    const d = this.driving;
    const fx = d ? Math.sin(d.ctrl.heading) : 0, fz = d ? Math.cos(d.ctrl.heading) : 1;
    const px = this.focusX, pz = this.focusZ;
    const tx = px + fx * 115, tz = pz + fz * 115;
    let seg = null as (typeof this.world.segments)[number] | null, bd = Infinity;
    for (const sgm of this.world.segments) {
      if (sgm.len < 34 || sgm.hw < 6) continue;
      if (Math.hypot(sgm.x - px, sgm.z - pz) < 70) continue;
      const dd = Math.hypot(sgm.x - tx, sgm.z - tz);
      if (dd < bd) { bd = dd; seg = sgm; }
    }
    if (!seg) return;
    const { x, z, dx, dz, hw } = seg;
    const alongZ = dz !== 0; // the road runs along z, so the barricade spreads along x
    const b = new MeshBuilder();
    const bw = hw * 2 - 1;
    const sx = alongZ ? bw : 1.2, sz = alongZ ? 1.2 : bw;
    b.box(sx, 1.1, sz, x, 0.55, z, 0xff8c00);
    b.box(alongZ ? bw : 1.25, 0.25, alongZ ? 1.25 : bw, x, 0.8, z, 0xffffff);
    const mesh = new THREE.Mesh(b.build(), paletteMaterial());
    mesh.castShadow = true;
    this.scene.add(mesh);
    const box = { minX: x - sx / 2, maxX: x + sx / 2, minZ: z - sz / 2, maxZ: z + sz / 2 };
    this.world.boxes.push(box);
    // the cruisers sit on the side the player approaches from, angled toward the oncoming car
    const approach = (px - x) * dx + (pz - z) * dz >= 0 ? 1 : -1;
    const cars: GameVehicle[] = [];
    for (const side of [-1, 1]) {
      const cx = x + approach * 3.2 * dx + side * (hw - 2.2) * -dz;
      const cz = z + approach * 3.2 * dz + side * (hw - 2.2) * dx;
      const heading = Math.atan2(approach * dx, approach * dz) + side * 0.5;
      cars.push(this.spawnVehicle('police', STATS.police.color, cx, cz, heading, 'parked'));
    }
    const rb: Roadblock = { x, z, mesh, box, cars };
    if (this.stars >= 4) {
      // a spike strip across the road on the approach side
      const sd = approach * Math.min(32, seg.len * 0.42);
      const sx = x + dx * sd, sz = z + dz * sd;
      const half = hw - 0.6;
      const sb = new MeshBuilder();
      const alongX = dx !== 0;
      sb.box(alongX ? 0.6 : half * 2, 0.07, alongX ? half * 2 : 0.6, sx, 0.04, sz, 0x2a2a30);
      for (let k = 0; k < 14; k++) {
        const o = -half + (k + 0.5) * (half * 2 / 14);
        sb.box(alongX ? 0.12 : 0.12, 0.16, 0.12, alongX ? sx : sx + o, 0.12, alongX ? sz + o : sz, 0xdadde6);
      }
      const smesh = new THREE.Mesh(sb.build(), paletteMaterial());
      this.scene.add(smesh);
      rb.strip = { mesh: smesh, x: sx, z: sz, dx, dz, half, used: false };
    }
    this.roadblocks.push(rb);
  }

  removeRoadblock(rb: Roadblock): void {
    if (rb.strip) { rb.strip.mesh.removeFromParent(); rb.strip.mesh.geometry.dispose(); }
    rb.mesh.removeFromParent();
    rb.mesh.geometry.dispose();
    const i = this.world.boxes.indexOf(rb.box);
    if (i >= 0) this.world.boxes.splice(i, 1);
    for (const c of rb.cars) if (c.ai !== 'player' && c !== this.driving) this.removeVehicle(c); // never delete a cruiser the player took
    this.roadblocks.splice(this.roadblocks.indexOf(rb), 1);
  }

  // ------------------------------------------------------------------ enter / exit / respawn
  nearestVehicle(r: number): GameVehicle | null {
    let best: GameVehicle | null = null, bd = r;
    for (const v of this.vehicles) {
      if (v.ctrl.wrecked || v === this.driving) continue;
      const d = Math.hypot(v.x - this.humans.player.x, v.z - this.humans.player.z) - v.ctrl.collisionRadius;
      if (d < bd) { bd = d; best = v; }
    }
    return best;
  }

  /** Move a conversation on (a named person's, or the story's). */
  advanceDialog(): void { if (this.dialogue.active) this.dialogue.advance(); else if (this.npcs.dialogOpen) this.npcs.advance(); else this.story.advanceDialog(); }

  /** Speedboats moored on the water: one on each stretch big enough (up to five). Climb in with F like any vehicle. */
  boats: GameVehicle[] = [];
  private boatsTried = false;
  private spawnBoats(): void {
    this.boatsTried = true;
    for (const r of this.world.waterRects) {
      if (this.boats.length >= 5) break;
      const w = r.maxX - r.minX, d = r.maxZ - r.minZ;
      if (w < 14 || d < 14) continue;
      const v = this.spawnVehicle('boat', 0xd62d3a, r.minX + 4.5, (r.minZ + r.maxZ) / 2, d > w ? 0 : Math.PI / 2, 'parked');
      v.isGigTarget = true; // never cleaned up as an abandoned car
      this.boats.push(v);
    }
    this.sky.spawn();
    this.desertRace.spawnBuggies();
    for (const reg of this.world.out?.regions ?? []) for (const dk of reg.docks) {   // boats moored at the isles' dock
      const v = this.spawnVehicle('boat', this.boats.length % 2 ? 0x2f7fd6 : 0xf2f2f2, dk.x, dk.z, dk.heading, 'parked');
      v.isGigTarget = true; this.boats.push(v);
    }
    const lake = this.world.out?.waters.find((w) => w.r > 40);
    if (lake) for (const dz of [-7, 7]) {   // two rowing boats moored on Mirror Lake's east side
      const v = this.spawnVehicle('boat', dz < 0 ? 0xf2f2f2 : 0x2f7fd6, lake.x + lake.r - 6, lake.z + dz, -Math.PI / 2, 'parked');
      v.isGigTarget = true; this.boats.push(v);
    }
  }

  /** Put the player behind the wheel of a car right away (no walking up to it). */
  boardVehicle(v: GameVehicle): void {
    v.ai = 'player';
    v.ensureFull();
    this.driving = v;
    this.onFoot = false;
    this.humans.setPlayerActive(false, 0, 0, 0);
    this.cameraRig.snap();
  }

  /** Is a job other than `except` running its shift right now? (one shift at a time) */
  jobOnDuty(except: EmergencyJob | null): boolean {
    return [this.paramedic, this.firefighter, this.patrol].some((j) => j !== except && j.onDuty);
  }

  enterExit(): void {
    if (this.state !== 'play') return;
    if (this.driving && !this.onFoot) {
      const v = this.driving;
      if (this.garageNear()) { this.hideouts.parkInGarage(); return; }
      if (v.ctrl.speed > 9 || this.sky.aloft(v)) return;
      const h = v.ctrl.heading;
      this.humans.setPlayerActive(true, v.x + Math.cos(h) * 2.6, v.z - Math.sin(h) * 2.6, h);
      this.onFoot = true;
      v.ai = 'parked';
      this.driving = null;
      this.lastDriven = v;
      this.cameraRig.snap();
    } else {
      const v = this.nearestVehicle(3.2);
      if (!v) return;
      if (!this.sky.canBoard(v)) return;
      // whoever was driving gets out: civilians run away, cops climb out too (also the empty roadblock cruisers)
      const hadDriver = v.ai === 'traffic' || v.ai === 'police' || (v.isPolice && v.ai === 'parked' && !v.owned);
      if (v.police || v.traffic || v.ai === 'police' || v.ai === 'traffic') {
        if (!v.isGigTarget) this.addHeat(v.isPolice ? 45 : this.mode === 'story' ? 8 : 20); // (in the story mode a carjacking is a small crime)
        v.traffic = null;
        v.police = null;
      }
      if (hadDriver) {
        if (v.isPolice || !this.occupants.hijack(v)) this.humans.ejectDriver(v.x, v.z, v.ctrl.heading, v.isPolice);
        v.ctrl.vx *= 0.2; v.ctrl.vz *= 0.2; // the car rolls to a stop as the driver bails out
      }
      if (!v.owned && !v.isGigTarget && v.ai === 'parked' && !v.isPolice && !hadDriver && !(this.mode === 'story' && !this.sideOpen) && rand01() < (this.mode === 'story' ? 0.1 : 0.3)) this.bus.emit({ type: 'carAlarm', vehicle: v });
      v.ai = 'player';
      v.ensureFull();
      this.driving = v;
      this.onFoot = false;
      this.humans.setPlayerActive(false, 0, 0, 0);
      this.cameraRig.snap();
      this.audio.thump();
      this.glovebox(v);
      // the collection: every kind of vehicle you have sat in is noted (n of all the kinds), the first time with a line
      const seen = (this.save.seenCars ??= []);
      if (!seen.includes(v.kind) && v.kind !== 'boat') {
        seen.push(v.kind); this.saveDirty = true;
        const total = Object.keys(VEHICLE_FILES).length;
        if (seen.length > 1) this.popups.spawn(v.x, 3.5, v.z, bi(`New vehicle! ${seen.length}/${total}`, `새 탈것! ${seen.length}/${total}`), '#ffd23a');
      }
      // story mode: stealing is how you get cars. A kind you have driven joins your garage (free), and money goes into upgrading it
      if (this.mode === 'story' && PLAYER_ROSTER.includes(v.kind) && !this.save.unlocked.includes(v.kind)) {
        this.unlockVehicle(v.kind);
        this.hud.toast(bi(`${v.kind[0].toUpperCase() + v.kind.slice(1)} added to your garage! Upgrade it there.`, `${v.kind} 차량이 차고에 추가됐어요! 차고에서 업그레이드하세요.`), 3600);
      }
    }
  }
  lastDriven: GameVehicle | null = null;

  private nearestGarage(x: number, z: number): { x: number; z: number } {
    let best = this.world.garages[0], bd = Infinity;
    for (const g of this.world.garages) {
      const d = Math.hypot(g.x - x, g.z - z);
      if (d < bd) { bd = d; best = g; }
    }
    return best;
  }

  private respawnAtGarage(): void {
    if (this.inside) {   // woken up outside: the shop is left behind
      this.inside = null; this.cameraRig.indoor = false; this.audio.setRoom(''); this.shopstaff.leave(); this.interiors.lightRoom(null);
      document.body.classList.remove('can-rob');
    }
    const g = this.nearestGarage(this.focusX, this.focusZ);
    const old = this.driving ?? this.lastDriven;
    if (old && this.vehicles.includes(old) && (old.owned || old.ctrl.wrecked)) this.removeVehicle(old);
    this.driving = null;
    const spot = this.freeSpot(g.x + 3.3, g.z + 10, 2.6);
    this.spawnPlayer(this.save.selected, spot.x, spot.z, Math.PI);
    this.indicators.clear();
    this.garageLock = true; // you roll out of the garage: do not walk straight back in
    this.cameraRig.snap();
  }

  /** The nearest spot to (x, z) where a car of radius r is clear of every building box and standing prop (the wake-up point must never trap you). */
  freeSpot(x: number, z: number, r: number): { x: number; z: number } {
    const w = this.world;
    const clear = (px: number, pz: number): boolean => {
      for (const q of w.boxes) if (px > q.minX - r && px < q.maxX + r && pz > q.minZ - r && pz < q.maxZ + r) return false;
      for (const c of w.circles) if (!c.dead && Math.hypot(c.x - px, c.z - pz) < c.r + r) return false;
      return true;
    };
    if (clear(x, z)) return { x, z };
    for (let d = 2; d <= 40; d += 2) for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      if (clear(px, pz)) return { x: px, z: pz };
    }
    return { x, z };
  }

  /** Unstick: put the car back on the avenue. */
  resetCar(): void {
    if (!this.driving) return;
    let p: { x: number; z: number; heading: number } = this.world.spawn;
    if (this.daily.active) { // onto the nearest road: a jump across town would be a shortcut
      const d = this.driving;
      const s = this.world.segments.reduce((a, b) => (Math.hypot(b.x - d.x, b.z - d.z) < Math.hypot(a.x - d.x, a.z - d.z) ? b : a));
      p = { x: s.x, z: s.z, heading: Math.atan2(s.dx, s.dz) };
    }
    this.driving.ctrl.reset(p.x, p.z, p.heading);
    this.cameraRig.snap();
  }

  // ------------------------------------------------------------------ garage (Pay & Spray)
  carProg(k: VehicleKind): CarProgress {
    this.save.cars ??= {};
    return (this.save.cars[k] ??= emptyCar());
  }
  paintOf(k: VehicleKind): number { return this.save.cars?.[k]?.paint || STATS[k].color; }
  applyLook(v: GameVehicle): void {
    const p = this.carProg(v.kind);
    v.ctrl.setUpgrades(p.up);
    v.setNeon(p.neon);
    v.setMods(p.up.reduce((a, b) => a + b, 0));
  }
  applyBody(): void {
    const b = (this.save.body ??= emptyBody());
    this.humans.setBody(b.health, b.power, b.speed);
  }
  /** Re-skin the car the player is driving after a paint change. */
  repaintCurrent(): void {
    const old = this.driving;
    if (!old) return;
    const hp = old.ctrl.hp, nitro = old.ctrl.nitro;
    const nv = this.spawnVehicle(old.kind, this.paintOf(old.kind), old.x, old.z, old.ctrl.heading, 'player', true);
    nv.owned = true; nv.ctrl.hp = hp; nv.ctrl.nitro = nitro;
    nv.ctrl.vx = old.ctrl.vx; nv.ctrl.vz = old.ctrl.vz;
    this.applyLook(nv);
    this.removeVehicle(old);
    this.driving = nv;
    this.cameraRig.snap();
  }

  garageModel(): GarageModel {
    const d = this.driving;
    const k = this.save.selected;
    const cp = this.carProg(k);
    let copNear = false;
    for (const v of this.policeVehicles()) if (Math.hypot(v.x - this.focusX, v.z - this.focusZ) < 30) { copNear = true; break; }
    return {
      cash: this.cash,
      repairCost: 100 + Math.round((1 - (d?.ctrl.hp ?? 1)) * 400),
      respray: { cost: resprayCost(this.stars), state: this.stars === 0 ? 'none' : copNear ? 'police' : 'ok' },
      register: { cost: 200, can: this.mode === 'story' && !!d && !d.owned && PLAYER_ROSTER.includes(d.kind) },
      unlocked: new Set(this.save.unlocked),
      selected: k,
      car: cp,
      body: this.save.body ?? emptyBody(),
      arms: { carried: this.guns.owned.filter((id) => this.loadout.carriedGun(id)), owned: [...this.guns.owned], reserve: { ...this.guns.reserve }, up: { ...this.guns.up }, stage: this.progression.stage(), gate: GUN_STAGE },
      gear: this.gear.shopList(),
    };
  }

  pay(price: number): boolean {
    // charm gets you a discount; the market moves from day to day; and shopkeepers are kinder to people they like (the district's feeling for you)
    price = Math.round(price * this.skills.priceMul * this.clock.market() * this.reputation.priceMul(this.focusX, this.focusZ) * (this.society?.priceMul(this.focusX, this.focusZ) ?? 1));
    if (this.cash < price) { this.hud.toast(t('ui.toast.notenough')); return false; }
    this.cash -= price;
    this.saveDirty = true;
    this.hud.setCash(this.cash);
    this.audio.cash();
    this.skills.add('charm', price / 100);
    return true;
  }

  openGarage(mode: 'garage' | 'arms' = 'garage'): void {
    openGarageMenu(this, mode);
  }

  closeGarage(): void {
    if (this.state !== 'garage') return;
    this.hud.closeGarage();
    document.getElementById('garage')?.classList.remove('in-garage');
    this.hideouts.menuClosed();
    this.state = 'play';
    this.garageLock = true;
    this.flushSave();
  }

  selectVehicle(k: VehicleKind): void {
    this.save.selected = k;
    this.saveDirty = true;
    const old = this.driving;
    if (!old) return;
    const hp = old.ctrl.hp;
    const nv = this.spawnVehicle(k, this.paintOf(k), old.x, old.z, old.ctrl.heading, 'player', true);
    nv.owned = true;
    this.applyLook(nv);
    nv.ctrl.hp = hp;
    this.removeVehicle(old);
    this.driving = nv;
    this.cameraRig.snap();
  }

  // ------------------------------------------------------------------ per-frame update
  /** Looking round, aiming and auto-aim (every mode). */
  aimControls(_playing: boolean): void {
    const input = this.input;
    const look = input.takeLook();
    // Aiming has two switches. AIM (right mouse, X, left trigger, the AIM button) puts the crosshair in the middle of the screen, tightens
    // the camera over the shoulder and keeps the body facing where the camera points. AUTO (B, D-pad down, the AUTO button) locks on to the
    // closest hostile in range, behind you too. With both off you walk and run normally. Sprinting lowers the gun.
    const pl0 = this.humans.player;
    const gun = this.onFoot && !this.inside && !this.climb && this.state === 'play' ? this.guns.current() : null;
    input.gunOut = this.onFoot && !!this.guns.current();
    if (gun) {
      if (input.wasPressed('AimToggle')) { this.aimOn = !this.aimOn; this.hud.toast(this.aimOn ? bi('Aim on', '조준 켜짐') : bi('Aim off', '조준 꺼짐'), 900); }
      if (input.wasPressed('KeyB') || input.wasPressed('AutoToggle')) this.setAutoAim(!this.autoAim, true);
    }
    const lowered = input.nitro || pl0.hp <= 0;
    const manual = !!gun && (this.aimOn || input.aimHeld) && !lowered;
    this.aimActive = manual;
    const auto = !!gun && this.autoAim && !manual && !lowered;
    this.cameraRig.aimMode = manual ? 1 : 0;
    if (this.onFoot) this.cameraRig.applyLook(look.x * (manual ? settings.aimSens : 1), look.y * (manual ? settings.aimSens : 1));
    if (manual) { pl0.aimT = Math.max(pl0.aimT, 0.3); pl0.aimYaw = this.cameraRig.moveYaw; }
    else if (gun && input.nitro) pl0.aimT = 0;
    this.updateCrosshair(gun, manual, auto);
  }

  /** Who drives what: the player's wheel, the traffic, the police. */
  private vehicleControls(dt: number, playing: boolean): void {
    const input = this.input;
    for (const v of this.vehicles) {
      switch (v.ai) {
        case 'player':
          if (playing && v === this.driving && !this.daily.holding) {
            v.control.throttle = input.throttle; v.control.steer = input.steer;
            v.control.handbrake = input.handbrake; v.control.nitro = input.nitro;
          } else {
            v.control.throttle = 0; v.control.steer = 0; v.control.handbrake = true; v.control.nitro = false;
          }
          break;
        case 'traffic': v.traffic?.update(dt, v, this.vehicles, this.rng, this.humans.list); break;
        case 'police': {
          const tg = this.chaseTarget();
          v.police?.update(dt, v, tg, this.world, this.stars);
          break;
        }
        default:
          v.control.throttle = 0; v.control.steer = 0; v.control.handbrake = true; v.control.nitro = false;
      }
    }

    // ---- physics
    // bikes show the player only while the player is riding them
    {
      const look = this.humans.player.look;
      for (const v of this.vehicles) v.ctrl.guard = v === this.driving ? this.skills.crashGuard : 1;
      this.softDriving(dt);
      for (const v of this.vehicles) if (v.isBike) v.setRider(v === this.driving && !this.onFoot, look.pants, look.shirt, look.skin);
    }
  }

  private vehiclePhysics(dt: number): void {
    const fx = this.fx;
    for (const v of this.vehicles) {
      const near = this.nearPlayer(v.x, v.z, 60);
      v.ctrl.update(dt, v.control, near ? fx : null);
    }
    this.collideVehicles();
    if (!this.zombie) this.collidePeds();

  }

  /** The streamed scenery and the props round the player. */
  worldFrame(dt: number): void {
    this.worldCullT -= dt;
    if (this.worldCullT <= 0) { this.worldCullT = 0.7; this.world.cullChunks(this.focusX, this.focusZ, this.chunkRadius); }
    { const cd = this.cameraRig.camera.getWorldDirection(this.camDirTmp); this.props.setFocus(this.focusX, this.focusZ, cd.x, cd.z); }
    this.props.update(dt);
  }

  /** The outbreak modes' driving: the wheel, bikes and physics (no traffic, police or people in the road). */
  driveWorld(dt: number, playing: boolean): void {
    this.vehicleControls(dt, playing);
    for (const v of this.vehicles) { v.ctrl.guard = 1; if (v.isBike) v.setRider(v === this.driving && !this.onFoot, this.humans.player.look.pants, this.humans.player.look.shirt, this.humans.player.look.skin); }
    this.vehiclePhysics(dt);
  }

  /** The stamina bar under the health bar. */
  updateStamina(): void {
    {
      const el = this.staminaEl ??= document.getElementById('stamina');
      const hp = this.humans;
      const show = this.onFoot && !this.inside && hp.stamina < 0.999;
      if (el) {
        el.hidden = !show;
        if (show) {
          (el.firstElementChild as HTMLElement).style.transform = `scaleX(${hp.stamina.toFixed(3)})`;
          el.classList.toggle('winded', hp.winded);
          el.classList.toggle('low', !hp.winded && hp.stamina < 0.3);
        }
      }
    }
  }

  /** Every marker of the town's ordinary life off (garages, gigs, stars). */
  hideTownMarkers(): void {
    this.hideSideBeacons();
    this.scene.traverse((o) => { if (o.userData.beacon) o.visible = false; }); // (every job, door and garage pillar of the town; the mode adds its own after)
  }

  update(rawDt: number): void {
    const dt = rawDt;
    this.time += dt;
    if (this.zombie) { this.zombie.update(dt); return; }
    const input = this.input;
    input.mode = this.onFoot ? 'foot' : 'car';

    if (input.wasPressed('Escape') && this.state === 'garage') this.closeGarage();
    if (this.state === 'dialog' && (input.wasPressed('KeyF') || input.wasPressed('Enter') || input.wasPressed('Space'))) this.advanceDialog();

    {
      const p = this.humans.player;
      this.choices.update(dt, input, this.state === 'play' && this.onFoot && !this.inside && !this.climb && p.hp > 0, p.x, p.z);
    }

    if (this.inside) {
      this.insides.update(dt);
      this.indicators.update(dt);   // or a bar left from outside stays stuck on the screen
      // knocked out in a shop: the state machine still has to run, or nothing ever brings you back
      if (this.humans.player.hp <= 0 || this.state === 'wasted' || this.state === 'busted' || this.state === 'wrecked') this.updateStateMachine(dt);
      return;
    }

    if (this.state === 'play') {
      if (this.locks.active) { /* F stops the lock needle */ }
      else if (this.daily.active && (input.wasPressed('KeyF') || input.wasPressed('KeyE'))) this.enterExit(); // during the daily run F only gets in and out of cars
      else if (input.wasPressed('KeyF') || input.wasPressed('KeyE')) {
        const here = this.interactions();
        if (here.list.length >= 2) this.choices.show(here.list, this.humans.player.x, this.humans.player.z);
        else if (here.extra && here.list.length === 1) here.list[0].run();   // the repair kit, dog or truck on its own
        else if (here.shut && here.list.length === 1) here.list[0].run();   // a shut door must not block the one other thing
        else {
        const lo = this.climber.option();
        const door = this.onFoot && !this.climb ? this.interiors.roomAt(this.humans.player.x, this.humans.player.z, 2.6) : null;
        const mach = this.onFoot && !lo && !door ? this.machines.nearest(this.humans.player.x, this.humans.player.z) : null;
        const home = this.onFoot && !lo && !door && !mach && !this.humans.player.roof ? this.hideouts.homeNear() : -1;
        const npc = this.onFoot && !lo && !door && !mach && home < 0 && !this.humans.player.roof ? this.npcs.nearest() : null;
        const cit = this.onFoot && !lo && !door && !mach && home < 0 && !npc && !this.humans.player.roof ? this.townsfolk.near() : null;
        const stop = this.onFoot && !lo && !door && !mach && home < 0 && !npc && !cit && !this.humans.player.roof ? this.transit.near() : -1;
        const wit = this.onFoot && !this.humans.player.roof ? this.witnesses.near() : null;
        const ani = this.animalPlay.near();
        const evh = this.countryEvents.near();
        const rdh = this.snow.near();
        const rsh = this.residents.near();
        const cph = this.camping.near();
        const mnh = this.mineWork.near();
        const jbh = this.regionJobs.near();
        const dvh = this.isleAdventure.near();
        const tdh = this.trade.near();
        if (rdh && this.snow.mode) this.snow.act(rdh);
        else
        if (this.animalPlay.mounted && ani) this.animalPlay.act(ani);
        else if (wit) this.witnesses.act(wit);
        else if (home >= 0) { if (this.hideouts.ownsHome(home)) this.enterBuilding(this.interiors.rooms.find((r) => r.id === 'home')!); else this.hideouts.buyHome(home); }
        else if (npc) this.npcs.talk(npc);
        else if (cit) this.townsfolk.talk(cit);
        else if (stop >= 0) this.transit.ride(stop);
        else if (ani && !lo && !door && !mach) this.animalPlay.act(ani);
        else if (tdh && !lo && !door && !mach) this.trade.act(tdh);
        else if (dvh && !lo && !door && !mach) this.isleAdventure.act(dvh);
        else if (jbh && !lo && !door && !mach) this.regionJobs.act(jbh);
        else if (mnh && !lo && !door && !mach) this.mineWork.act(mnh);
        else if (cph && !lo && !door && !mach) this.camping.act(cph);
        else if (rsh && !lo && !door && !mach) this.residents.act(rsh);
        else if (evh && !lo && !door && !mach) this.countryEvents.act(evh);
        else if (rdh && !lo && !door && !mach) this.snow.act(rdh);
        else if (this.onFoot && !lo && !door && !mach && !this.humans.player.roof && (this.fishing.active || this.fishing.atWater()) && this.fishing.press()) { /* fishing */ }
        else if (this.driving && !this.onFoot && this.fishing.boatBite() && this.fishing.press()) { /* reeling in from the boat */ }
        else if (lo) this.climber.start(lo);
        else if (door && !this.humans.player.roof) this.enterBuilding(door);
        else if (mach) this.machines.use(mach);
        else this.enterExit();
        }
      }
      if (input.wasPressed('KeyR')) { if (this.onFoot) this.guns.reload(); else this.resetCar(); }
    }

    this.aimControls(this.state === 'play');
    const playing = this.state === 'play';
    this.vehicleControls(dt, playing);
    // night and rain empty the streets: fewer people out walking
    // Kids Play has no pedestrians at all: the streets are for driving
    this.humans.civLimit = Math.min(46, Math.max(8, Math.round(45 * (this.clock.rush ? 1.25 : 1) * (1 - 0.65 * this.env.night - (this.humans.raining ? 0.2 : 0)))));
    this.medics.update(dt);
    this.race.drive(dt);
    this.desertRace.drive(dt);
    this.lights.update(dt);
    this.animals.update(dt);
    this.news.update(dt);
    this.vehiclePhysics(dt);
    this.worldFrame(dt);
    this.assaultCooldown = Math.max(0, this.assaultCooldown - dt);
    this.updateHumans(dt, playing);
    this.popups.update(dt);
    this.slash.update(dt);

    this.vehicleLifecycle(dt);
    this.maintainTraffic();
    this.dressNearbyCars(dt);
    this.occupants.update(dt);
    this.busLine.update(dt);
    this.towing.update(dt);
    this.windowFolk.update(dt);
    this.nightBugs.update(dt);
    this.outskirts?.update(dt);
    this.seasonDecor.update(dt);
    this.crowdSpots(dt);
    this.cityWorks.update(dt);
    this.streetShops.tick(dt);
    this.life.update(dt);
    this.racket.update(dt);
    this.cityEvents.update(dt);
    this.errands.update(dt);
    this.valley.update(dt);
    this.countrylife.update(dt);
    this.animalPlay.update();
    this.explore.update(dt);
    this.countryEvents.update(dt);
    this.residents.update(dt);
    this.camping.update(dt);
    this.mineWork.update(dt);
    this.regionJobs.update(dt);
    this.sky.update(dt);
    this.isleAdventure.update(dt);
    this.desertRace.update(dt);
    this.trade.update(dt);
    this.snow.update(dt);
    this.atmos.update(dt);
    this.interiors.animateShutters(dt);
    this.shopstaff.outdoor(dt);
    this.streetT -= dt; if (this.streetT <= 0) { this.streetT = 0.5; const nearShop = this.interiors.street(this.focusX, this.focusZ, this.clock.hour); this.audio.setStreet(this.inside ? 0 : Math.max(0, 1 - nearShop / 28)); this.rainShelter(); }
    this.updateWanted(dt);
    this.updateHeli(dt);
    this.updateCombo(dt);
    this.updateGarageZones();
    const side = this.sideOpen && !this.daily.active; // side jobs and street trouble wait while a daily run is on
    if (!side) this.hideSideBeacons();
    if (side) this.gigs.update(dt);
    if (this.state === 'play') {
      this.mood.update(dt); this.districts.update(dt); this.regionWeather.update(dt); this.sitters.update(dt); this.progress.tick(dt); this.shops.tickBank(dt); this.fishing.update(dt); if (!this.daily.active) { this.delivery.update(dt); this.gangs.update(dt); } if (!this.boatsTried) this.spawnBoats();
      this.negotiation.update(dt); this.clock.update(dt); this.townsfolk.update(dt); this.society.update(dt); this.townlife.update(dt); this.completion.update(dt); this.crossfire.update(dt); this.gear.update(dt); this.bag.update(); this.escapes.update(dt); this.phone.update(dt); this.challenge.update(dt); this.daily.update(dt); this.juice.update(); this.indicators.update(dt); this.barricades.update(dt); this.sandbox.update(); this.progression.update(dt); this.fires.update(dt); this.chaos.update(dt); this.thieves.update(dt); this.reputation.update(dt); this.npcs.update(dt); this.skills.update(dt); this.buddy.update(dt);
      if (side) { this.roofDash.update(dt); this.sideQuests.update(dt); this.range.update(dt); this.taxi.update(dt); this.race.update(dt); this.festival.update(dt); this.communityDay.update(dt); this.favours.update(dt); this.morningPaper.update(); this.accident.update(dt); this.busker.update(dt); this.paramedic.update(dt); this.firefighter.update(dt); this.patrol.update(dt); this.riots.update(dt); this.truckHeist.update(dt); this.director.update(dt); }
    }
    if (this.driving && !this.onFoot) this.progress.add('driveM', Math.abs(this.driving.ctrl.forwardSpeed) * dt);
    this.dialogue.update(dt);
    this.story.update(dt);
    this.updateShot(dt);
    this.townCare.update(dt);
    this.beats.update(dt);
    this.tips.update(dt);
    this.onboard.update(dt);
    this.kits.update(dt);
    this.pet.update(dt);
    this.incidents.update(dt);
    this.foodTruck.update(dt);
    this.locks.update(dt);
    this.cases.update(dt);
    this.stunts.update(dt);
    this.bosses.update(dt);
    this.book.update(dt);
    this.market.update(dt);
    this.voices.update(dt);
    this.collectibles.update(dt);
    this.collectStars();
    this.updatePickups(dt);
    if (this.state === 'play' && this.onFoot) this.guns.update(dt, this.input.fireHeld, this.input.wasPressed('Attack') || this.input.wasPressed('KeyJ'));
    else if (this.state === 'play' && this.driving && !this.inside && this.driveBy(dt)) { /* firing from the car window */ }
    else this.guns.tick(dt);
    this.updateStateMachine(dt);

    // ---- presentation
    this.updateLights();
    this.updatePrompt();
    this.updateAudio(dt);
    this.buildBlips();
    this.updateGuide(dt);
    const d = this.driving;
    this.hud.update(this.followable, d ? d.ctrl.hp : 1, d ? d.ctrl.nitro : 1, d ? d.ctrl.nitroActive : false, this.blips.slice(0, this.blipCount), dt);
    const pl = this.humans.player;
    this.hud.setStory(this.daily.active ? null : this.race.active ? this.race.pillInfo() : this.story.hudInfo());
    this.hud.setStoryProgress(this.story.progressText());
    this.hud.setStoryList(!this.hud.storyOpen || this.state === 'dialog' || this.race.active || this.daily.active || this.story.done ? null : this.story.checklist().steps);
    this.hud.setTelemetryVisible(!!d);
    this.hud.setFootMode(this.onFoot);
    this.updateStamina();
    this.loadout.render();
    this.hud.setAmmo(this.onFoot || (this.driving && this.guns.current() && this.guns.current()!.id !== 'rocket' && this.guns.current()!.id !== 'grenade') ? this.guns.hudText() : null, `${this.aimOn ? 'AIM' : ''}${this.aimOn && this.autoAim ? ' \u00B7 ' : ''}${this.autoAim ? 'AUTO' : ''}`);
    this.hud.setReloadButton(this.onFoot && this.guns.needsReload());
    this.hud.setPlayerHp(Math.max(0, pl.hp / pl.maxHp));
    this.hud.setWantedBanner(this.stars > 0);
    this.hud.setRadio(this.stars > 0 && this.state === 'play' ? this.radioLine(dt) : '');
    if (this.stars === 0) { this.radioSeen = ''; this.radioT = 0; }

    if (this.saveDirty) {
      this.saveTimer -= dt;
      if (this.saveTimer <= 0) { this.flushSave(); this.saveTimer = 3; }
    }
  }

  /** Story guidance: road route to the goal, the guide arrow and its distance. */
  updateGuide(dt: number): void {
    const o = this.zombie ? this.zombie.goal : this.daily.active ? this.daily.guideGoal() : this.race.active ? this.race.guideGoal() : this.today.goal() ?? this.story.objective();
    this.goal = o;
    if (!o) { this.route = null; this.hud.setNav(null, ''); this.hud.setRoute(null); return; }
    const fx = this.focusX, fz = this.focusZ;
    const straight = Math.hypot(o.x - fx, o.z - fz);
    this.routeT -= dt;
    const moved = this.route ? Math.hypot(this.route.pts[this.route.pts.length - 1].x - o.x, this.route.pts[this.route.pts.length - 1].z - o.z) > 4 : true;
    if (this.routeT <= 0 || moved) { this.routeT = 0.6; this.route = this.nav.route(fx, fz, o.x, o.z); }
    else this.route!.pts[0] = { x: fx, z: fz };
    if (straight < 14 && !o.prop) { this.hud.setNav(null, t('ui.nav.here')); this.hud.setRoute(null); return; }
    const pts = this.route!.pts;
    // aim along the road: the first waypoint that is far enough ahead (or straight at the goal when it is close)
    let tx = o.x, tz = o.z;
    if (straight > 35) {
      for (let k = 1; k < pts.length; k++) if (Math.hypot(pts[k].x - fx, pts[k].z - fz) > 22) { tx = pts[k].x; tz = pts[k].z; break; }
    }
    const f = this.camDir;
    this.cameraRig.camera.getWorldDirection(f);
    const dx = tx - fx, dz = tz - fz;
    const along = dx * f.x + dz * f.z, side = dx * -f.z + dz * f.x;
    const m = Math.max(this.route!.len, straight);
    this.hud.setNav(Math.atan2(side, along), `${Math.round(m / 5) * 5} m`);
    this.hud.setRoute(pts);
  }

  /** The crosshair: where it points, how open it is (moving and firing widen it), red over a hostile. */
  private updateCrosshair(gun: GunDef | null, manual: boolean, auto: boolean): void {
    this.hud.setGunOut(this.onFoot && !!this.guns.current());
    this.hud.setAimButtons(this.aimOn || this.input.aimHeld, this.autoAim);
    const pl = this.humans.player;
    if (gun && manual) {
      this.guns.updateAim();
      const ap = this.guns.aimPoint!;
      pl.aimPitch = Math.max(-0.8, Math.min(0.9, Math.atan2(ap.y - 1.4, Math.max(1.5, Math.hypot(ap.x - pl.x, ap.z - pl.z)))));
      const base: Record<GunId, number> = { pistol: 6, smg: 12, shotgun: 24, rocket: 18, paint: 10, grenade: 20 };
      const gap = base[gun.id] + Math.min(14, pl.speed * 1.8) + pl.recoil * 10;
      const round = gun.id === 'shotgun' || gun.id === 'rocket' || gun.id === 'grenade';
      this.hud.setCrosshair(true, gap, ap.hostile, round, gun.id === 'rocket' && ap.heli, false);
      this.hud.setLockOn(false);
      return;
    }
    if (gun && auto) {
      this.guns.updateAutoAim(Math.min(35, gun.range * 0.7));
      const ap = this.guns.aimPoint;
      if (ap) {
        // turn to the target, even if it is behind you
        pl.aimT = Math.max(pl.aimT, 0.3);
        pl.aimYaw = Math.atan2(ap.x - pl.x, ap.z - pl.z);
        pl.aimPitch = Math.max(-0.8, Math.min(0.9, Math.atan2(ap.y - 1.4, Math.max(1.5, Math.hypot(ap.x - pl.x, ap.z - pl.z)))));
        // the crosshair itself moves onto the target (the camera stays put); a target off the screen or behind the camera gets the
        // crosshair on the screen edge with an arrow pointing toward it
        const v = this.autoV.set(ap.x, ap.y, ap.z).project(this.cameraRig.camera);
        if (v.z > 1) { v.x = -v.x; v.y = -v.y; }
        let px = (v.x * 0.5 + 0.5) * window.innerWidth, py = (-v.y * 0.5 + 0.5) * window.innerHeight;
        const W = window.innerWidth, H = window.innerHeight, m = 44;
        const off = v.z > 1 || px < m || px > W - m || py < m || py > H - m;
        let edge: number | null = null;
        if (off) {
          const cx = W / 2, cy = H / 2;
          let dx = px - cx, dy = py - cy;
          if (Math.abs(dx) < 1 && Math.abs(dy) < 1) dy = 1;
          const k = Math.min((W / 2 - m) / (Math.abs(dx) || 1e-6), (H / 2 - m) / (Math.abs(dy) || 1e-6));
          px = cx + dx * k; py = cy + dy * k;
          edge = (Math.atan2(dy, dx) * 180) / Math.PI;
        }
        const base: Record<GunId, number> = { pistol: 6, smg: 12, shotgun: 24, rocket: 18, paint: 10, grenade: 20 };
        const gap = base[gun.id] + Math.min(14, pl.speed * 1.8) + pl.recoil * 10;
        this.hud.setCrosshair(true, gap, true, gun.id === 'shotgun' || gun.id === 'rocket' || gun.id === 'grenade', gun.id === 'rocket' && ap.heli, false, { x: px, y: py, edge });
        this.hud.setLockOn(false);
        return;
      }
    } else this.guns.aimPoint = null;
    this.hud.setCrosshair(false);
    this.hud.setLockOn(false);
  }
  private autoV = new THREE.Vector3();

  /** Auto-aim on or off (remembered between sessions); the settings menu and the B key both use this. */
  setAutoAim(on: boolean, toast: boolean): void {
    this.autoAim = on;
    try { localStorage.setItem('smashtown.autoaim2', on ? '1' : '0'); } catch { /* ignore */ }
    if (toast) this.hud.toast(on ? bi('Auto-aim on', '자동 조준 켜짐') : bi('Auto-aim off', '자동 조준 꺼짐'), 900);
    this.onAutoAimChange?.();
  }
  onAutoAimChange: (() => void) | null = null;

  /** Aim switches (see update): manual aim starts off each session, auto-aim is remembered. */
  aimOn = false;
  /** Manual aim is in use this frame (held, or switched on with the touch AIM button). */
  aimActive = false;
  autoAim = (() => { try { return localStorage.getItem('smashtown.autoaim2') !== '0'; } catch { return true; } })();

  /**
   * Drive-by: with a pistol, SMG, shotgun or paintball gun out you can fire from the car (left click, or X on a controller). It aims at the
   * closest hostile within 30 m, otherwise straight ahead. Keys 2-4 pick the gun while driving. Returns true when it handled the guns this frame.
   */
  driveBy(dt: number): boolean {
    const input = this.input, pl = this.humans.player;
    for (let k = 2; k <= 4; k++) {
      if (!input.wasPressed('Digit' + k)) continue;
      const id = this.loadout.item(SLOTS[k - 1]);
      if (id && isGun(id)) pl.weapon = weaponIndex(id);
    }
    const g = this.guns.current();
    if (!g || g.id === 'rocket' || g.id === 'grenade') return false;
    this.guns.updateAutoAim(30);
    if (!this.guns.aimPoint) {
      // nothing to aim at: shoot ahead of the car
      const d = this.driving!;
      this.guns.aimPoint = { x: d.x + Math.sin(d.ctrl.heading) * 30, y: 1.3, z: d.z + Math.cos(d.ctrl.heading) * 30, t: 30, hostile: false, heli: false, auto: true };
    }
    this.guns.update(dt, input.fireHeld, input.wasPressed('Attack') || input.wasPressed('KeyJ'));
    return true;
  }

  /** Street pickups: health, armor, cash, burger stands. */
  updatePickups(dt: number): void {
    const pl = this.humans.player;
    const d = this.driving;
    this.pickups.update(dt, this.focusX, this.focusZ, this.onFoot ? 1.7 : 3.2, (type) => {
      if (this.state !== 'play') return false;
      if (type === 'health') return this.onFoot ? pl.hp < pl.maxHp : !!d && d.ctrl.hp < 0.999;
      if (type === 'burger') return this.onFoot && pl.hp < pl.maxHp && this.cash >= 15;
      if (type === 'armor') return this.humans.armor < 50;
      if (type === 'ammo') return this.guns.owned.some((g) => !GUNS[g].infinite);
      return true;
    }, (type, value) => {
      const x = this.focusX, z = this.focusZ;
      if (type === 'health') {
        if (this.onFoot) { pl.hp = Math.min(pl.maxHp, pl.hp + 40); this.popups.spawn(x, 3, z, '+40 HP', '#ff5f7a'); }
        else if (d) { d.ctrl.hp = Math.min(1, d.ctrl.hp + 0.35); this.popups.spawn(x, 3, z, bi('REPAIR', '수리'), '#ff5f7a'); }
      } else if (type === 'burger') {
        this.cash -= 15; this.hud.setCash(this.cash); this.saveDirty = true;
        pl.hp = pl.maxHp; this.popups.spawn(x, 3, z, bi('Burger! -$15, full HP', '버거! -$15, 체력 회복'), '#ffb23d');
      } else if (type === 'ammo') {
        for (const g of this.guns.owned) if (!GUNS[g].infinite) this.guns.addAmmo(g, Math.ceil(GUNS[g].pack / 2));
        this.popups.spawn(x, 3, z, bi('+AMMO', '+탄약'), '#ff9a3d');
        this.saveDirty = true;
      } else if (type === 'armor') {
        this.humans.armor = Math.min(50, this.humans.armor + 25); this.popups.spawn(x, 3, z, '+25 ARMOR', '#4da3ff');
      } else {
        const v = this.scaled(value, 0.05); // cash lying in the street: loose change in the story mode
        this.addCash(v, 'other'); this.popups.spawn(x, 3, z, `+$${v}`, '#3dff8a');
      }
      this.audio.cash();
    });
    this.hud.setPlayerArmor(this.humans.armor / 50);
  }

  /** When you come back to a story save: one short reminder of where you were and what is next. Nothing for a brand-new game. */
  welcomeBack(): void {
    if (this.mode !== 'story' || this.story.done || (this.story.ch === 0 && this.story.step === 0)) return;
    const info = this.story.hudInfo();
    if (!info) return;
    this.hud.toast(`${bi('Welcome back', '다시 오셨네요')} - ${info.title}${info.text ? ': ' + info.text : ''}`, 5200);
  }

  /** A clue about the stranger G (from a radio rumour or a friend). Each one counts once; the ending reads how many you found. */
  addClue(id: string): void {
    const c = (this.save.clues ??= []);
    if (c.includes(id)) return;
    c.push(id);
    this.saveDirty = true;
    this.hud.toast(bi(`New clue about G (${c.length})`, `G에 대한 새 단서 (${c.length})`), 3200);
  }

  /** Bonnie's gear (0 to 2): each level makes her cover fire 25% stronger, so at most +50%. Returns false when it is already at the top. */
  buddyGearUp(n = 1): boolean {
    const cur = this.save.buddyGear ?? 0;
    if (cur >= 2) return false;
    this.save.buddyGear = Math.min(2, cur + n);
    this.saveDirty = true;
    return true;
  }
  get buddyPower(): number { return 1 + 0.25 * (this.save.buddyGear ?? 0); }

  /** Donna's loyalty card: every finished delivery gets a stamp (once she has shown you the card); four stamps earn a box of donuts. */
  stampCard(): void {
    if (this.mode !== 'story' || (this.save.fstory?.donna ?? 0) < 2) return;
    const n = (this.save.stamps ?? 0) + 1;
    if (n >= 4) {
      this.save.stamps = 0;
      this.gear.give('donut', 3);
      this.hud.toast(bi("Donna's card is full: a box of three donuts!", '도나의 카드가 가득 찼어요: 도넛 세 개!'), 3600);
    } else {
      this.save.stamps = n;
      this.hud.toast(bi(`Donna's card: ${n}/4 stamps`, `도나의 카드: 도장 ${n}/4`), 2600);
    }
    this.saveDirty = true;
  }

  private looted = new WeakSet<GameVehicle>();
  private lootAt = 0;
  /** A stolen car sometimes has a little cash in the glovebox: small, once per car, not too often, and never during the story opening. */
  private glovebox(v: GameVehicle): void {
    if (this.mode !== 'story' || !this.sideOpen || v.owned || v.isGigTarget || v.isPolice || this.looted.has(v)) return;
    this.looted.add(v);
    const now = performance.now() / 1000;
    if (now < this.lootAt || rand01() > 0.25) return;
    this.lootAt = now + 40;
    const n = this.scaled(5 + Math.floor(rand01() * 16), 1);
    this.addCash(n, 'other');
    this.popups.spawn(this.focusX, 3, this.focusZ, bi(`Glovebox: +$${n}`, `글러브박스: +$${n}`), '#3dff8a');
  }

  /** Pick up golden stars by touching them (in a car or on foot). */
  private collectStars(): void {
    if (this.state !== 'play') return;
    const i = this.collectibles.tryCollect(this.focusX, this.focusZ, this.onFoot ? 2.4 : 4, this.onFoot ? this.humans.player.y : 0);
    if (i < 0) return;
    this.progress.add('stars');
    const star = this.scaled(300, 0.17);
    this.addCash(star, 'stars');
    this.popups.spawn(this.focusX, 3, this.focusZ, `+$${star}`, '#ffe27a');
    this.saveDirty = true;
    this.hud.setCollectibles(this.collectibles.count, this.collectibles.total);
    this.hud.toast(`${t('ui.stars_found')} ${this.collectibles.count}/${this.collectibles.total}  +$${star}`, 2200);
    this.audio.cash();
  }

  private fx = {
    skid: (x: number, z: number, h: number) => this.vfx.addSkid(x, z, h),
    dust: (x: number, z: number, vx: number, vz: number, n: number) => this.vfx.emitDust(x, z, vx, vz, n),
  };

  private chaseTarget() {
    const d = this.driving;
    if (d && !this.onFoot) {
      return { x: d.x, z: d.z, vx: d.ctrl.vx, vz: d.ctrl.vz, speed: d.ctrl.speed, onFoot: false };
    }
    return { x: this.humans.player.x, z: this.humans.player.z, vx: 0, vz: 0, speed: 0, onFoot: true };
  }

  /** Drive all humans (player on foot, foot cops, civilians). */
  updateHumans(dt: number, playing: boolean): void {
    const pl = this.humans.player;
    const d = this.driving;
    this.copCars.length = 0;
    for (const v of this.vehicles) if (v.ai === 'police' && !v.ctrl.wrecked) this.copCars.push({ x: v.x, z: v.z });
    let want = this.onFoot && playing ? [0, 1, 2, 3, 4, 5][this.stars] : 0;
    if (this.onFoot && playing && this.gigs.active?.id === 'brawl') want = Math.max(want, 4);
    const ctx: HumanCtx = {
      input: playing && !this.climb ? this.input : this.idleInput,
      camYaw: this.cameraRig.moveYaw,
      vehicles: this.vehicles,
      wantCops: want,
      wantRiot: want > 0 ? (this.stars >= 5 ? 3 : this.stars >= 4 ? 2 : 0) : 0,
      wantShooters: want > 0 ? (this.stars >= 4 ? 3 : this.stars >= 2 ? 2 : 0) : 0,
      playerActive: this.onFoot,
      playerCarX: d ? d.x : pl.x, playerCarZ: d ? d.z : pl.z, playerCarSpeed: d ? d.ctrl.speed : 0,
      policeCars: this.copCars,
      time: this.time,
    };
    this.humans.renderer.focusX = this.focusX; this.humans.renderer.focusZ = this.focusZ;   // (the models are for the people near you: on foot the player, in a car the car)
    this.humans.update(dt, ctx);
    this.climber.apply(dt);
    this.policeFire.update(dt);
    this.cameraRig.ignore = this.onFoot && this.humans.player.roof ? this.humans.player.roof.box : null;
    if (this.onFoot) {
      // sprint dust puffs at the feet
      if (pl.speed > 6.2 && pl.grounded) {
        this.dustAcc += dt;
        if (this.dustAcc > 0.1) {
          this.dustAcc = 0;
          this.vfx.emitDust(pl.x - Math.sin(pl.heading) * 0.3, pl.z - Math.cos(pl.heading) * 0.3, -Math.sin(pl.heading) * 2, -Math.cos(pl.heading) * 2, 1);
        }
      }
    }
    if (this.onFoot) {
      const f = this.foot;
      f.position.set(pl.x, pl.y - 0.1, pl.z);
      f.heading = pl.heading;
      f.forwardSpeed = pl.speed; f.speed = pl.speed;
      f.sprinting = pl.speed > 6.2;
    }
  }

  private staminaEl: HTMLElement | null = null;
  idleInput = { throttle: 0, steer: 0, handbrake: false, nitro: false, wasPressed: () => false } as unknown as Input;

  private humanHooks(): HumanHooks {
    return {
      onHit: (att, tgt, atk, x, y, z, killed) => {
        const word = atk.popup === 'smash' ? t('pop.smash') : atk.popup === 'wham' ? t('pop.wham') : t('pop.pow');
        this.popups.spawn(x, y + 0.5, z, word, atk.popup === 'smash' ? '#ff8c00' : atk.popup === 'wham' ? '#e6b800' : '#ff3b3b');
        this.vfx.emitSparks(x, y, z, 6 + Math.round(atk.dmg / 8));
        this.vfx.emitFire(x, y, z, 4, 0.12); // starburst polyhedra
        this.vfx.emitDebris(x, y, z, 0, 0, 0xffd500, 3);
        this.hitStop = Math.max(this.hitStop, atk.stop);
        if (att.role === Role.Player) this.indicators.hitHuman(tgt);
        this.cameraRig.shake(Math.min(0.7, atk.dmg / 70));
        this.audio.impact(att.weapon === 1 && atk.kind === 'swing' ? 'bat' : atk.kind === 'kick' ? 'kick' : 'punch');
        if (att.role === Role.Player && !tgt.ally) this.skills.fought();
        if (att.role === Role.Player && this.assaultCooldown <= 0) {
          this.addHeat(tgt.gang ? 0 : tgt.role === Role.Cop ? 20 : 8);
          this.assaultCooldown = 0.8;
          if (tgt.role === Role.Civ) { this.bus.emit({ type: 'civAssaulted', x: tgt.x, z: tgt.z }); this.townsfolk.hurt(tgt, att); }
        }
        void killed;
      },
      onSmash: (c, vx, vz) => this.smashProp(c, vx, vz, 9, true),
      onVehicleHit: (att, v, ix, iz, atk) => {
        v.ctrl.vx += (ix * atk.push * 0.5) / v.ctrl.stats.mass;
        v.ctrl.vz += (iz * atk.push * 0.5) / v.ctrl.stats.mass;
        v.ctrl.damage(atk.dmg * 0.0012);
        this.indicators.hitVehicle(v);
        this.vfx.emitSparks(v.x - ix * 1.5, 1, v.z - iz * 1.5, 6);
        this.audio.impact('kick');
        this.damageTotal += atk.dmg * 40;
        void att;
      },
      onPlayerHurt: () => { this.cameraRig.shake(0.35); this.audio.thump(); this.input.rumble(0.9, 0.6, 180); },
      onCopDown: (h) => {
        if (this.stars >= 2 && rand01() < 0.3) this.cinematic(0.4);
        this.addCash(POLICE_PAY.copKO, 'police');
        this.progress.add('copsKO');
        this.bus.emit({ type: 'copDown', total: this.humans.copsDefeated });
        if (rand01() < 0.55) this.pickups.drop(h.x, h.z, (['cash', 'health', 'ammo'] as const)[Math.floor(rand01() * 3)], POLICE_PAY.dropCash);
        this.addHeat(15);
        this.vfx.emitFire(h.x, 1, h.z, 4, 0.3);
      },
      onCivDown: (h, by) => {
        const ko = h.citizen >= 0;
        if (ko) this.townsfolk.knockOut(h, !!by && by.role === Role.Player);
        this.bus.emit({ type: 'civKilled', x: h.x, z: h.z, human: h, byPlayer: !!by && by.role === Role.Player, ko });
      },
      onWitnessStart: (h) => this.popups.spawn(h.x, h.y + 2.6, h.z, bi('📞 Calling the cops!', '📞 경찰에 신고 중!'), '#ffd23a'),
      onWitnessCall: (h) => {
        this.popups.spawn(h.x, h.y + 2.6, h.z, bi('Reported!', '신고 완료!'), '#ff3b3b');
        this.addHeat(40);
      },
      onZombieDown: (h) => this.zombie?.knocked(h),
      onGangDown: (h) => this.bus.emit({ type: 'gangDown', x: h.x, z: h.z }),
      onSwing: (att, atk) => {
        this.audio.whoosh(atk.kind !== 'punch');
        if (atk.kind === 'swing' && att.role === Role.Player) this.slash.fire(att.x, att.y + 1.1, att.z, att.heading);
      },
      onPickup: (kind) => { if (kind === 'bat') this.loadout.set('bat'); this.hud.toast(kind === 'bat' ? bi('You picked up a baseball bat! (it is in your melee slot, 1)', '야구방망이를 주웠어요! (근접 칸에 넣었어요, 1)') : t('ui.toast.baton')); this.audio.cash(); this.saveDirty = true; },
      onStep: () => this.audio.step(),
      onWhiff: () => { /* dodged */ },
    };
  }

  // ------------------------------------------------------------------ vehicle <-> vehicle / ped collisions
  private collideVehicles(): void {
    const vs = this.vehicles;
    for (let i = 0; i < vs.length; i++) {
      const a = vs[i];
      for (let j = i + 1; j < vs.length; j++) {
        const b = vs[j];
        if (Math.abs(a.x - b.x) > 8 || Math.abs(a.z - b.z) > 8) continue;
        if (a.ctrl.airborne && a.ctrl.position.y > 1.2) continue;
        if (b.ctrl.airborne && b.ctrl.position.y > 1.2) continue;
        const ca = a.ctrl, cb = b.ctrl;
        const fa = [Math.sin(ca.heading), Math.cos(ca.heading)];
        const fb = [Math.sin(cb.heading), Math.cos(cb.heading)];
        const rsum = ca.collisionRadius + cb.collisionRadius;
        let pen = 0, nx = 0, nz = 0;
        for (const oa of ca.collisionOffsets) {
          for (const ob of cb.collisionOffsets) {
            const dx = a.x + fa[0] * oa - (b.x + fb[0] * ob);
            const dz = a.z + fa[1] * oa - (b.z + fb[1] * ob);
            const d = Math.hypot(dx, dz);
            if (d < rsum && rsum - d > pen) { pen = rsum - d; nx = d > 1e-4 ? dx / d : 1; nz = d > 1e-4 ? dz / d : 0; }
          }
        }
        if (pen <= 0) continue;
        const ma = ca.stats.mass, mb = cb.stats.mass;
        const ia = 1 / ma, ib = 1 / mb;
        const share = pen / (ia + ib);
        ca.position.x += nx * share * ia; ca.position.z += nz * share * ia;
        cb.position.x -= nx * share * ib; cb.position.z -= nz * share * ib;
        const vn = (ca.vx - cb.vx) * nx + (ca.vz - cb.vz) * nz;
        if (vn >= 0) continue;
        const jimp = (-(1.35) * vn) / (ia + ib);
        ca.vx += nx * jimp * ia; ca.vz += nz * jimp * ia;
        cb.vx -= nx * jimp * ib; cb.vz -= nz * jimp * ib;
        const s = -vn;
        if (s > 3) {
          const midX = (a.x + b.x) / 2, midZ = (a.z + b.z) / 2;
          this.vfx.emitSparks(midX, 0.8, midZ, Math.min(10, 2 + s * 0.4));
          ca.damage(s * 0.005 * Math.min(2, Math.max(0.5, mb / ma)));
          cb.damage(s * 0.005 * Math.min(2, Math.max(0.5, ma / mb)));
          const pl = a === this.driving ? a : b === this.driving ? b : null;
          if (pl) {
            const other = pl === a ? b : a;
            this.cameraRig.shake(Math.min(1, s / 22));
            if (s > 9) this.hitStop = Math.max(this.hitStop, 0.03);
            this.audio.crash(s);
            this.damageTotal += s * 120;
            if (s > 6 && this.heatCooldown <= 0 && !other.isPolice && other.ai === 'traffic') {
              this.minorOffense(10);
              this.heatCooldown = 1.2;
              if (!this.crashScene) this.crashScene = { x: midX, z: midZ, fee: 30, rep: 1, t: 25, still: 0, who: 'car' };
              this.popups.spawn(other.x, 3, other.z, bi('Hey! Watch it!', '이봐요! 조심해요!'), '#ffb347');
            }
          } else if (this.nearPlayer(midX, midZ, 50)) this.audio.crash(s * 0.6);
        }
      }
    }
  }

  private collidePeds(): void {
    for (const v of this.vehicles) {
      const c = v.ctrl;
      if (c.speed < 3 || c.wrecked) continue;
      const fxv = Math.sin(c.heading), fzv = Math.cos(c.heading);
      for (const off of c.collisionOffsets) {
        const h = this.humans.hitByVehicle(v.x + fxv * off, v.z + fzv * off, c.collisionRadius, c.vx, c.vz);
        if (h && v === this.driving) {
          if (v.kind === 'bicycle' || (v.kind === 'scooter' && c.speed < 6)) { this.audio.thump(); continue; } // a bike brushing past is not a hit-and-run
          this.minorOffense(c.speed < 6 && h.state !== St.Dead ? 5 : (h.role === Role.Cop ? 20 : 15) + (h.state === St.Dead && h.role === Role.Civ ? 5 : 0)); // a slow bump is an accident, not an attack
          if (h.role === Role.Civ) this.bus.emit({ type: 'civRunOver', x: h.x, z: h.z, killed: h.state === St.Dead });
          this.cleanDriveT = 0;
          if (h.state !== St.Dead && h.role === Role.Civ) this.crashScene = { x: h.x, z: h.z, fee: 60, rep: 3, t: 25, still: 0, who: 'person' };
          this.audio.thump();
          this.vfx.emitDebris(h.x, 1, h.z, c.vx, c.vz, 0xe85a4f, 4);
          this.cameraRig.shake(0.25);
        }
      }
    }
  }

  // ------------------------------------------------------------------ lifecycle (wrecks, recycling)
  vehicleLifecycle(dt: number): void {
    this.heatCooldown = Math.max(0, this.heatCooldown - dt);
    for (const v of [...this.vehicles]) {
      const c = v.ctrl;
      if (c.hp <= 0 && !c.wrecked) {
        v.markWrecked();
        this.vfx.explosion(v.x, v.z);
        this.bus.emit({ type: 'explosion', x: v.x, z: v.z, byPlayer: false });
        this.chaos.carBlew(v.x, v.z, this.chaos.depthOf(v));
        if (this.nearPlayer(v.x, v.z, 70)) { this.audio.explosion(); this.cameraRig.shake(0.5); }
        if (v === this.driving) continue; // handled by the state machine
        if (v.ai === 'police') {
          this.addCash(v === this.hunter ? POLICE_PAY.hunter : POLICE_PAY.car, 'police'); this.addHeat(30);
          if (v === this.hunter) { this.popups.spawn(v.x, 3, v.z, bi(`BOUNTY $${POLICE_PAY.hunter}!`, `현상금 $${POLICE_PAY.hunter}!`), '#ffd23a'); this.hunter = null; this.progress.add('bounties'); }
        }
        v.ai = 'wreck';
        v.wreckTimer = 8;
      }
      if (c.wrecked && v.ai === 'wreck') {
        v.wreckTimer -= dt;
        if (this.nearPlayer(v.x, v.z, 80)) {
          v.smokeAcc += dt;
          if (v.smokeAcc > 0.08) { v.smokeAcc = 0; this.vfx.emitFire(v.x, 1, v.z, 1, 0.8); this.vfx.emitSmoke(v.x, 1.4, v.z, true, 1); }
        }
        if (v.wreckTimer <= 0) this.removeVehicle(v);
        continue;
      }
      // the body sags and leans as it takes damage (a hurt car looks hurt before it burns)
      if (!c.wrecked && this.nearPlayer(v.x, v.z, 90)) {
        const dmg = Math.max(0, 1 - c.hp), ch = v.ctrl.model.chassis;
        if (Math.abs(dmg - v.dmgShown) > 0.02) {
          v.dmgShown = dmg;
          ch.scale.set(1 + 0.025 * dmg, 1 - 0.09 * dmg, 1 + 0.02 * dmg);
          ch.rotation.z = (Math.round(v.x) % 2 ? 1 : -1) * 0.05 * dmg;
        }
      }
      // damage smoke / flames at the hood
      if (!c.wrecked && c.hp < 0.6 && this.nearPlayer(v.x, v.z, 80)) {
        v.smokeAcc += dt;
        const rate = c.hp < 0.3 ? 0.07 : 0.16;
        if (v.smokeAcc > rate) {
          v.smokeAcc = 0;
          const hx = v.x + Math.sin(c.heading) * 1.6, hz = v.z + Math.cos(c.heading) * 1.6;
          this.vfx.emitSmoke(hx, 1.1, hz, c.hp < 0.3);
          if (c.hp < 0.3) this.vfx.emitFire(hx, 1.0, hz, 1, 0.3);
        }
      }
      // police that stood down leave once nobody can see them
      if (v.despawnT > 0 && v.ai === 'traffic') {
        v.despawnT -= dt;
        if (v.despawnT <= 0) {
          // leave as soon as they are out of the camera's view (or far away); if they linger in view, give up after 20 s more
          if (!this.nearPlayer(v.x, v.z, 50) || !this.inCameraView(v.x, v.z) || v.despawnExtra > 20) { this.removeVehicle(v); continue; }
          v.despawnT = 2; v.despawnExtra += 2;
        }
      }
      // recycle faraway AI (police are removed instead of being moved back into the city)
      if (v.ai === 'traffic' && this.outskirts?.isOurs(v)) { /* the valley's own cars are kept by outskirts.ts */ }
      else if (v.ai === 'traffic' && !v.isGigTarget && !this.nearPlayer(v.x, v.z, 200)) {   // (a job's target, like the moving convoy, is not moved out from under the player)
        if (v.isPolice) { this.removeVehicle(v); continue; }
        this.relocate(v);
      }
      else if (v.ai === 'police' && !this.nearPlayer(v.x, v.z, 190)) { this.removeVehicle(v); continue; } // they give up when left far behind (no rubber-banding back)
      else if (v.ai === 'parked' && !v.owned && !v.isGigTarget && !this.nearPlayer(v.x, v.z, 240) && !this.roadblocks.some((r) => r.cars.includes(v))) this.removeVehicle(v);
    }
  }

  private camDir = new THREE.Vector3();
  /** Is the ground point in front of the camera (roughly on screen) and not too far? */
  private camDirTmp = new THREE.Vector3();
  private worldCullT = 0;
  /** How far (m) the buildings are drawn: beyond it the fog has hidden them anyway. */
  chunkRadius = 520;
  private dressT = 0;
  /** Parked and passing cars near the camera get their models too (the ones far off keep the cheap low-poly body): at most `carModelBudget` at once. */
  carModelBudget = 24;
  private spotT = 0;
  private streetT = 0;
  /**
   * Where the street's people stop by, by their kind, the time and the weather. A passer-by is a worker, a student, a tourist or just a local
   * (by the slot): workers wait at the bus stops in the morning rush and sit on the benches at lunch, students gather in the plaza and the park after
   * school, tourists stop in the plaza, the park and on the beach by day, everybody goes to the plaza and the park in the evening, and in rain or a storm
   * everybody waits under the bus stop roofs. Every few seconds one place near the player holds the right kind of strollers who pass it for a while.
   */
  private crowdSpots(dt: number): void {
    if (this.inside || this.mode === 'classic' || this.state !== 'play') return;   // (the automated tests run in classic: the ambient crowd stays out of their way)
    this.spotT -= dt; if (this.spotT > 0) return;
    this.spotT = 10;
    const c = this.clock, rain = this.weatherKind === 'rain' || this.weatherKind === 'storm', hr = c.hour;
    const kindOf = (h: { slot: number }): 'worker' | 'student' | 'tourist' | 'local' => ['worker', 'student', 'tourist', 'local', 'worker'][h.slot % 5] as 'worker' | 'student' | 'tourist' | 'local';
    const lots = (...d: string[]) => this.world.lots.filter((l) => d.includes(l.district as string)).map((l) => ({ x: (l.x0 + l.x1) / 2, z: (l.z0 + l.z1) / 2 }));
    const any = () => true;
    let spots: { x: number; z: number }[] = [], pick: (h: { slot: number }) => boolean = any, secs = 18;
    if (rain) { spots = this.props.busStops(); secs = 26; }
    else if (c.rush && hr < 12) { spots = this.props.busStops(); pick = (h) => kindOf(h) === 'worker'; }
    else if (c.lunch) { spots = this.props.benches(); pick = (h) => kindOf(h) !== 'tourist'; }
    else if (hr >= 14 && hr < 17) { spots = lots('plaza', 'park'); pick = (h) => kindOf(h) === 'student'; }
    else if (hr >= 9.5 && hr < 17) { spots = lots('plaza', 'park', 'beach'); pick = (h) => kindOf(h) === 'tourist'; }
    else if (hr >= 17 && hr < 22) { spots = lots('plaza', 'park'); }
    if (!spots.length) return;
    const p = this.humans.player; let best: { x: number; z: number } | null = null, bd = 90 * 90;
    for (const b of spots) { const d = (b.x - p.x) ** 2 + (b.z - p.z) ** 2; if (d < bd && d > 12 * 12 && rand01() < 0.55) { bd = d; best = b; } }
    if (best) this.humans.gather(best.x, best.z, 3, 50, secs, pick);
  }

  dressNearbyCars(dt: number): void {
    this.dressT -= dt;
    if (this.dressT > 0) return;
    this.dressT = 0.3;
    let used = 0;
    for (const v of this.vehicles) if (v.ctrl.model.full) used++;
    // (the cars within 30 m always get their models, a few beyond the budget: the one you stand next to must never be a box)
    const extra = Math.max(0, used - this.carModelBudget) < 6;
    if (used >= this.carModelBudget && !extra) return;
    // up to three cars a time, the nearest ones first, within 170 m and in the picture
    const cands: { v: GameVehicle; d2: number }[] = [];
    for (const v of this.vehicles) {
      if (v.ctrl.model.full || v.ctrl.wrecked) continue;
      const d2 = (v.x - this.focusX) ** 2 + (v.z - this.focusZ) ** 2;
      if (d2 < 170 * 170 && this.inCameraView(v.x, v.z)) cands.push({ v, d2 });
    }
    cands.sort((a, b) => a.d2 - b.d2);
    for (const c of cands.slice(0, 3)) { if (used >= this.carModelBudget && c.d2 > 30 * 30) break; c.v.ensureFull(); used++; }
  }

  inCameraView(x: number, z: number): boolean {
    const cam = this.cameraRig.camera;
    cam.getWorldDirection(this.camDir);
    const dx = x - cam.position.x, dz = z - cam.position.z;
    const d = Math.hypot(dx, dz);
    if (d > 240) return false;
    const fl = Math.hypot(this.camDir.x, this.camDir.z) || 1;
    return (dx * this.camDir.x + dz * this.camDir.z) / (Math.max(d, 0.001) * fl) > 0.3;
  }

  /** How the weather changes the road: fewer cars in rain and snow, and in snow they crawl. */
  weatherTraffic(): { count: number; speed: number } {
    const k = this.weatherKind;
    return k === 'storm' ? { count: 0.6, speed: 0.8 } : k === 'rain' ? { count: 0.75, speed: 0.9 } : k === 'snow' ? { count: 0.7, speed: 0.65 } : k === 'fog' ? { count: 0.85, speed: 0.85 } : { count: 1, speed: 1 };
  }

  private maintainTraffic(): void {
    const wt = this.weatherTraffic();
    TrafficBrain.speedMul = wt.speed;
    const quota = Math.max(4, Math.round(this.trafficTarget * wt.count));
    let n = 0;
    for (const v of this.vehicles) if (v.ai === 'traffic' && !v.isPolice && !this.outskirts?.isOurs(v)) n++; // only ordinary cars count toward the traffic quota
    if (n < quota) this.spawnTraffic(false);
    else if (n > quota + 2) {
      const v = this.vehicles.find((q) => q.ai === 'traffic' && !q.isPolice && !this.outskirts?.isOurs(q) && !this.nearPlayer(q.x, q.z, 60));
      if (v) this.removeVehicle(v);
    }
  }

  /** How far the police can see, as a fraction of the clear-day range: night, rain, snow and above all fog and storms hide you better. */
  policeSight(): number {
    const w: Record<string, number> = { clear: 1, rain: 0.8, snow: 0.75, fog: 0.55, storm: 0.6 };
    return Math.max(0.4, (w[this.weatherKind] ?? 1) * (1 - 0.3 * this.env.night) * (this.locks.lightOn ? 0.8 : 1));
  }

  /** Under the shop awnings: in the rain the people nearby run for cover (a few at a time, up to ten waiting). */
  private shelterSpots: { x: number; z: number }[] | null = null;
  private rainShelter(): void {
    this.shelterSpots ??= this.world.storefronts.map((s) => ({ x: s.x + s.dirX * (Math.abs(s.dirX) * s.w / 2 + Math.abs(s.dirZ) * s.d / 2 + 1.4), z: s.z + s.dirZ * (Math.abs(s.dirX) * s.w / 2 + Math.abs(s.dirZ) * s.d / 2 + 1.4) }));
    if (!this.humans.raining || this.inside) return;
    let waiting = 0; for (const h of this.humans.list) if (h.shelter) waiting++;
    if (waiting < 10) this.humans.sendToShelter(this.shelterSpots, 2);
  }

  private updateWanted(dt: number): void {
    if (this.stars === 0) {
      this.police.manage(dt);
      // petty heat (a bump, a smashed bench) fades by itself a few seconds after the last thing: it must never pile up into a star for no reason
      this.crimeT += dt;
      if (this.heat > 0 && this.crimeT > 6) this.heat = Math.max(0, this.heat - 5 * dt);
      return;
    }
    let nearest = Infinity;
    for (const v of this.policeVehicles()) nearest = Math.min(nearest, Math.hypot(v.x - this.focusX, v.z - this.focusZ));
    this.crimeT += dt;
    this.unseen = nearest > 85 * this.policeSight() ? this.unseen + dt : 0;
    if (this.unseen > 6 && this.crimeT > 12 && this.heat > this.minHeat) {
      this.heat = Math.max(this.minHeat, this.heat - 12 * this.hideMul() * dt);
      let s = 0;
      for (let i = 0; i < STAR_HEAT.length; i++) if (this.heat >= STAR_HEAT[i]) s = i + 1;
      if (s < this.stars) {
        this.stars = s;
        this.hud.setWanted(s);
        if (s === 0) { this.hud.toast(t('ui.toast.lost')); this.clearWanted(); this.bus.emit({ type: 'wantedLost' }); }
      }
    }
    // survival bonus at high heat
    if (this.stars >= 4) {
      this.survivalAcc += dt * this.stars * 8 * POLICE_PAY.survival;
      if (this.survivalAcc >= 50) { this.addCash(Math.floor(this.survivalAcc), 'police'); this.survivalAcc = 0; }
    }
    this.police.manage(dt);

    // busted: cops on you while stopped
    if (this.state === 'play') {
      const d = this.driving;
      const stopped = !this.onFoot && (d ? d.ctrl.speed < 3.5 : false);
      let close = false;
      for (const v of this.policeVehicles()) {
        if (Math.hypot(v.x - this.focusX, v.z - this.focusZ) < 7.5) { close = true; break; }
      }
      this.bustTimer = stopped && close ? this.bustTimer + dt : Math.max(0, this.bustTimer - dt * 1.5);
      if (this.bustTimer > 3.0) this.busted();
    }
  }

  private fineText(n: number): string { return n > 0 ? tf('ui.toast.busted', { n }) : bi('Bail waived - you are nearly broke', '보석금 면제 - 거의 파산 상태예요'); }

  /** Fixes the station outcome (for tests): 0-0.2 warning, 0.2-0.5 bribe, above that full bail. */
  bustRoll: number | null = null;
  private busted(): void {
    if (this.daily.active) { this.daily.fail(bi('busted', '체포됐어요')); return; }
    this.state = 'busted';
    this.stateTimer = 2.8;
    // the station: usually you pay bail, sometimes the officer takes a bribe instead (half), and now and then you are let off with a warning
    const roll = this.bustRoll ?? rand01();
    let fine = fineFor(this.cash, 0.1, 2500); // bail: 10% of cash, free under $500
    let note = '';
    if (fine > 0 && roll < 0.2) { fine = 0; note = bi(' - The officer lets you off with a warning.', ' - 경찰이 경고만 주고 풀어줬어요.'); }
    else if (fine > 0 && roll < 0.5) { fine = Math.round(fine / 2); note = bi(' - You slipped the officer a bribe: half price.', ' - 경찰에게 뇌물을 줘서 절반만 냈어요.'); }
    this.cash -= fine;
    this.saveDirty = true;
    this.hud.setCash(this.cash);
    this.hud.setOverlay('ui.busted', fine === 0 && note ? note.replace(/^ - /, '') : this.fineText(fine) + note);
    this.offerWaiver(fine);
    this.audio.thump();
  }

  /** The app's rewarded ad: pay nothing for this one. (Not during the story's opening, nor in the sandbox.) */
  private offerWaiver(fine: number): void {
    if (fine <= 0 || !adReady() || this.mode === 'sandbox' || (this.mode === 'story' && !this.story.done && this.story.ch === 0)) return;
    this.stateTimer = 7; // (time to decide)
    this.hud.offer(`\u{1F4FA} ${bi(`Watch an ad: get the $${fine} back`, `광고 보고 벌금 $${fine} 면제`)}`, () => watchAd((earned) => {
      if (!earned || this.state === 'play') return;
      this.cash += fine; // (handed back, not earned)
      this.saveDirty = true;
      this.hud.setCash(this.cash);
      this.hud.offer(null);
      this.audio.cash();
      this.hud.toast(bi(`Fine waived: $${fine} is yours again`, `벌금 면제: $${fine}를 돌려받았어요`), 3000);
      this.stateTimer = 1.2;
    }));
  }

  updateCombo(dt: number): void {
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }
    const mult = Math.min(10, 1 + Math.floor(this.comboCount / 2));
    this.hud.setCombo(Math.max(0, this.comboTimer / 4), this.comboCount > 0 ? mult : 1);
  }

  /** Once a day: a login bonus that grows with the streak of days in a row (up to a week). Returns the amount, or 0 if already claimed today. */
  claimLogin(now = new Date()): number {
    const today = todayKey(now);
    const prev = this.save.login;
    if (prev?.day === today) return 0;
    const y = new Date(now); y.setDate(y.getDate() - 1);
    const streak = prev && prev.day === todayKey(y) ? Math.min(7, prev.streak + 1) : 1;
    this.save.login = { day: today, streak };
    const bonus = (this.mode === 'story' ? 30 : 150) * streak;
    this.addCash(bonus, 'other');
    this.flushSave();
    this.hud.toast(`${bi('Daily bonus', '출석 보너스')} $${bonus} · ${bi(`day ${streak} in a row`, `${streak}일 연속`)}`, 3600);
    return bonus;
  }

  /** Fade out and arrive somewhere else on foot (the bus line uses this). */
  travelTo(x: number, z: number, heading: number, label: string): void {
    if (this.fading || this.state !== 'play') return;
    this.fadeThen(() => {
      this.humans.setPlayerActive(true, x, z, heading);
      this.syncFoot();
      this.cameraRig.snap();
      this.hud.toast(label, 1600);
    });
  }

  updateGarageZones(): void {
    for (const b of this.garageBeacons) b.update(1 / 60);
    const d = this.driving;
    if (!d || this.onFoot || this.state !== 'play') return;
    let near = false;
    for (const g of this.world.garages) {
      if (Math.hypot(g.x - d.x, g.z - d.z) < 7) near = true;
    }
    if (!near) { this.garageLock = false; return; }
    if (this.garageLock || d.ctrl.speed > 14) return;
    if (this.gigs.onGarageArrival()) { this.garageLock = true; return; }
    // (driving up to a garage no longer takes you in by itself: the prompt asks, and F says yes)
  }

  /** Is your car stopped by a garage door, with nothing else in the way, so that F would drive in? */
  garageNear(): boolean {
    const d = this.driving;
    if (this.daily.active || !d || this.onFoot || this.state !== 'play' || this.inside || this.garageLock || d.ctrl.speed > 9) return false;
    for (const g of this.world.garages) if (Math.hypot(g.x - d.x, g.z - d.z) < 7) return true;
    return false;
  }

  private updateStateMachine(dt: number): void {
    if (this.state === 'play') {
      const d = this.driving;
      // a daily run ends here, with no fine, no lost ammunition and no clinic
      if (this.daily.active) {
        if (d && d.ctrl.wrecked && !this.onFoot) this.daily.fail(bi('car wrecked', '차가 부서졌어요'));
        else if (this.onFoot && this.humans.player.hp <= 0) this.daily.fail(bi('knocked out', '쓰러졌어요'));
        return;
      }
      if (d && d.ctrl.wrecked && !this.onFoot) {
        this.state = 'wrecked';
        this.stateTimer = 2.8;
        const fine = fineFor(this.cash, 0.06, 1500);
        this.cash -= fine;
        this.saveDirty = true;
        this.hud.setCash(this.cash);
        this.hud.setOverlay('ui.wrecked', this.fineText(fine));
        this.offerWaiver(fine);
      } else if (this.onFoot && this.humans.player.hp <= 0) {
        this.state = 'wasted';
        this.stateTimer = 2.8;
        const fine = fineFor(this.cash, 0.06, 1500);
        this.cash -= fine;
        this.saveDirty = true;
        this.hud.setCash(this.cash);
        this.hud.setOverlay('ui.wasted', this.fineText(fine));
        this.offerWaiver(fine);
      }
    } else if (this.state === 'busted' || this.state === 'wrecked' || this.state === 'wasted') {
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        this.hud.setOverlay(null);
        const wasWreck = this.state === 'wrecked';
        const was = this.state;
        this.state = 'play';
        // time passes while you are out of it: the clinic, the station, the tow yard (a game hour is a real minute)
        { const skip = was === 'wasted' ? 4 : was === 'busted' ? 2 : 1;
          const h = this.clock.hour + skip; if (h >= 24) { this.clock.day++; } this.clock.hour = h % 24;
          this.pendingWake = was === 'wasted' ? bi('You wake up at the clinic. Four hours have passed.', '병원에서 깨어났어요. 네 시간이 지났어요.')
            : was === 'busted' ? bi('You are let out of the station. Two hours have passed.', '경찰서에서 풀려났어요. 두 시간이 지났어요.')
            : bi('Your wreck was towed to the garage. An hour has passed.', '망가진 차가 차고로 견인됐어요. 한 시간이 지났어요.'); }
        this.clearWanted();
        if (!wasWreck) for (const v of this.policeVehicles()) this.removeVehicle(v);
        this.humans.healPlayer();
    this.humans.armor = 0;
    this.guns.loseAmmo();
        this.humans.setPlayerActive(false, 0, 0, 0);
        this.respawnAtGarage();
        // the clinic after a knock-out and the station after an arrest: you come round indoors and walk out the door
        const wakeRoom = was === 'wasted' ? this.interiors.rooms.find((r) => r.id === 'hospital') : was === 'busted' ? this.interiors.rooms.find((r) => r.id === 'police') : null;
        if (wakeRoom) { this.lastDriven = this.driving; this.driving = null; this.onFoot = true; this.insides.wakeIn(wakeRoom); }
        if (this.pendingWake) { this.hud.toast(this.pendingWake, 3600); this.pendingWake = ''; }
      }
    }
  }

  // ------------------------------------------------------------------ presentation helpers
  private radioT = 0;
  private radioText = '';
  private radioSeen = '';
  /** The police radio: what the cops are told about you. Refreshed every few seconds; reacts to a car swap and to losing them. */
  /** Standing still on foot in the dark or among trees (a park, the woods) with no one in sight lets the heat drop much faster: hiding is a way out. */
  hideMul(): number {
    if (!this.onFoot || this.humans.player.speed > 0.6) return 1;
    const cover = this.env.night > 0.5 || this.districts.current === 'park' || this.districts.current === 'forest';
    return cover ? 2.4 : 1;
  }

  /** Which stage of the police response this is (shown at the start of the radio line). */
  policePhase(): { id: string; en: string; ko: string } {
    if (this.stars <= 0) return { id: 'patrol', en: 'Patrol', ko: '순찰' };
    if (this.unseen > 2) return { id: 'search', en: 'Search', ko: '수색' };
    if (this.stars >= 5) return { id: 'manhunt', en: 'Manhunt', ko: '대규모 수색' };
    if (this.stars === 4) return { id: 'swat', en: 'SWAT', ko: '특수부대' };
    if (this.stars === 3 || this.roadblocks.length > 0) return { id: 'blockade', en: 'Blockade', ko: '봉쇄' };
    return { id: 'pursuit', en: 'Pursuit', ko: '추격' };
  }

  private radioLine(dt: number): string {
    this.radioT -= dt;
    if (this.radioT > 0) return this.radioText;
    this.radioT = 2.5;
    const d = this.driving;
    const hue = (c: number): string[] => {
      const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      if (mx - mn < 28) return mx < 70 ? ['black', '검은'] : mx > 190 ? ['white', '흰색'] : ['grey', '회색'];
      if (r >= g && r >= b) return g > b + 40 && g > 120 ? ['yellow', '노란'] : ['red', '빨간'];
      if (g >= r && g >= b) return ['green', '초록'];
      return ['blue', '파란'];
    };
    const pl = this.humans.player;
    let near = Infinity;
    for (const c of this.copCars) near = Math.min(near, Math.hypot(c.x - pl.x, c.z - pl.z));
    const seen = near < 55;
    const spot = this.reputation.area(pl.x, pl.z);
    const place = bi(AREA_NAMES[spot][0], AREA_NAMES[spot][1]);
    let what: string;
    if (d && d.kind !== 'police') {
      const h = hue(d.color);
      const nm = t(('veh.' + d.kind) as Parameters<typeof t>[0]);
      const name = !nm || nm.startsWith('veh.') ? d.kind : nm;   // (a kind with no translated name, such as the bus or the ambulance, is called by its code name)
      what = bi(`${h[0]} ${name.toLowerCase()}`, `${h[1]} ${name}`);
    } else what = bi('suspect on foot', '도보 용의자');
    const swapped = !!this.radioSeen && this.radioSeen !== what;
    this.radioSeen = what;
    this.radioText = swapped ? bi('Suspect switched vehicles!', '용의자가 차를 바꿨다!')
      : seen ? bi(`Suspect in sight: ${what}, ${place}`, `용의자 확인: ${what}, ${place}`)
      : bi(`Lost visual. Last seen in ${place}`, `시야에서 놓침. 마지막 위치: ${place}`);
    const ph = this.policePhase();
    this.radioText = `${bi(ph.en, ph.ko).toUpperCase()} · ${this.radioText}`;
    return this.radioText;
  }

  updateLights(): void {
    this.humans.renderer.heroLift = this.inside ? 0 : this.env.night * 0.045;
    const n = this.env.night * (this.blackout ? 0.06 : 1);
    // the windows follow people's evening: bright from dusk until about midnight, dimming through the small hours as the city goes to sleep, and a few come back on before dawn
    const hr = this.clock.hour;
    const sleepy = hr >= 0 && hr < 5.5 ? 1 - Math.min(1, hr / 2) * 0.62 + (hr > 4 ? (hr - 4) * 0.2 : 0) : 1;
    this.world.windowMaterial.emissiveIntensity = n * 1.1 * Math.min(1, sleepy);
    this.world.signMaterial.emissiveIntensity = 0.15 + n * 1.0;
    this.props.lampHeadMaterial.emissiveIntensity = 0.15 + n * 3.2;
    this.props.setNight(n);
    const nl = this.env.night; // a blackout takes the street lights, not the headlights
    VehicleFactory.sharedHead.emissiveIntensity = 0.6 + nl * 2.6;
    const flash = Math.floor(this.time * 7) % 2 === 0;
    const sirens = this.stars > 0 || this.roadblocks.length > 0 || this.medics.active || this.paramedic.onDuty || this.firefighter.onDuty || this.patrol.onDuty;
    VehicleFactory.sirenRed.emissiveIntensity = sirens ? (flash ? 3.4 : 0.15) : 0.2;
    VehicleFactory.sirenBlue.emissiveIntensity = sirens ? (flash ? 0.15 : 3.4) : 0.2;
    const d = this.driving;
    if (d) {
      const m = d.ctrl.model;
      m.headMat.emissiveIntensity = 0.6 + nl * 2.6;
      if (m.headGlow) {
        m.headGlow.visible = nl > 0.05;
        (m.headGlow.material as THREE.MeshBasicMaterial).opacity = Math.min(0.6, nl * 0.6);
      }
      if (m.blob) m.blob.visible = this.useBlob;
    }
  }

  /**
   * Everything F could do where the player stands, on foot. With two or more the player picks; a single one is left to the usual
   * order. `shut` says a closed shop door is here too.
   */
  private interactions(): { list: Choice[]; shut: boolean; extra?: boolean } {
    const list: Choice[] = [];
    const pl = this.humans.player;
    if (!this.onFoot || this.climb || pl.roof || this.snow.mode || this.animalPlay.mounted) return { list, shut: false };
    const add = (prompt: string, run: () => void) => list.push({ label: prompt.replace(/^\[F\]\s*/, ''), run });
    const near = <T>(o: { near(): T | null; prompt(x: T): string; act(x: T): void }) => { const x = o.near(); if (x) add(o.prompt(x), () => o.act(x)); };

    const wit = this.witnesses.near();
    if (wit) add(this.witnesses.prompt(), () => this.witnesses.act(wit));
    const npc = this.npcs.nearest();
    const cit = npc ? null : this.townsfolk.near();
    if (npc) add(this.npcs.prompt(npc), () => this.npcs.talk(npc));
    else if (cit) add(this.townsfolk.prompt(cit), () => this.townsfolk.talk(cit));

    const door = this.interiors.roomAt(pl.x, pl.z, 2.6);
    const shut = !!door && this.shopClosed(door);
    const home = door ? -1 : this.hideouts.homeNear();
    if (door && !shut) add(`${bi('[F] Enter', '[F] 들어가기')} ${bi(door.en, door.ko)}`, () => this.enterBuilding(door));
    else if (home >= 0) {
      if (this.hideouts.ownsHome(home)) add(bi('[F] Go home', '[F] 집에 들어가기'), () => this.enterBuilding(this.interiors.rooms.find((r) => r.id === 'home')!));
      else add(`${bi('[F] Buy this house', '[F] 이 집 사기')} - $${Hideouts.HOME_PRICE.toLocaleString('en-US')}`, () => this.hideouts.buyHome(home));
    }

    const stop = this.transit.near();
    if (stop >= 0) add(this.transit.prompt(stop), () => this.transit.ride(stop));
    near(this.animalPlay); near(this.trade); near(this.isleAdventure); near(this.regionJobs); near(this.mineWork);
    near(this.camping); near(this.residents); near(this.countryEvents); near(this.snow);
    const lo = this.climber.option();
    if (lo) add(lo.up ? bi('[F] Climb the ladder', '[F] 사다리 오르기') : bi('[F] Climb down', '[F] 내려가기'), () => this.climber.start(lo));
    const mach = this.machines.nearest(pl.x, pl.z);
    if (mach) add(this.machines.prompt(mach), () => this.machines.use(mach));
    const extra = [this.kits.option(), this.pet.option(), this.foodTruck.option(), this.locks.option(), ...this.cases.options(), ...this.gifts.options()].filter((c): c is Choice => !!c);
    list.push(...extra);
    const car = this.nearestVehicle(3.2);
    if (car && car.ctrl.speed < 4) add(t('ui.hint.enter_car'), () => this.enterExit());   // a car driving past is not a choice
    return { list, shut, extra: extra.length > 0 };
  }

  private updatePrompt(): void {
    if (this.state !== 'play' || this.choices.open) { this.hud.setPrompt(null); return; }
    if (this.onFoot) {
      const here = this.interactions();
      if (here.list.length >= 2) { this.hud.setPrompt(`${bi('[F] Choose', '[F] 고르기')}: ${here.list.slice(0, 4).map((c) => c.label).join(' / ')}`); return; }
      if (here.shut && here.list.length === 1) { this.hud.setPrompt(`[F] ${here.list[0].label}`); return; }
      const lo = this.climber.option();
      const door = this.climb ? null : this.interiors.roomAt(this.humans.player.x, this.humans.player.z, 2.6);
      if (lo) this.hud.setPrompt(lo.up ? bi('[F] Climb the ladder', '[F] 사다리 오르기') : bi('[F] Climb down', '[F] 내려가기'));
      else if (door && !this.humans.player.roof) this.hud.setPrompt(this.shopClosed(door) ? `${bi(door.en, door.ko)} - ${bi('closed for the night', '밤에는 닫았어요')}` : `${bi('[F] Enter', '[F] 들어가기')} ${bi(door.en, door.ko)}`);
      else {
        const mach = this.machines.nearest(this.humans.player.x, this.humans.player.z);
        const hm = mach ? -1 : this.hideouts.homeNear();
        const nn = mach || hm >= 0 ? null : this.npcs.nearest();
        const ctn = mach || hm >= 0 || nn ? null : this.townsfolk.near();
        const bs = mach || hm >= 0 || nn ? -1 : this.transit.near();
        const an = mach || hm >= 0 || nn || bs >= 0 ? null : this.animalPlay.near();
        const mnd = mach || hm >= 0 || nn || bs >= 0 || an ? null : this.mineWork.near();
        const jbd = mach || hm >= 0 || nn || bs >= 0 || an || mnd ? null : this.regionJobs.near();
        const dvd = mach || hm >= 0 || nn || bs >= 0 || an || mnd ? null : this.isleAdventure.near();
        const tdd = mach || hm >= 0 || nn || bs >= 0 || an || mnd ? null : this.trade.near();
        const cpd = mach || hm >= 0 || nn || bs >= 0 || an || mnd || jbd || dvd || tdd ? null : this.camping.near();
        const rsd = mach || hm >= 0 || nn || bs >= 0 || an || cpd || mnd ? null : this.residents.near();
        const ev = mach || hm >= 0 || nn || bs >= 0 || an || rsd || cpd || mnd ? null : this.countryEvents.near();
        const rd = this.snow.mode ? this.snow.near() : mach || hm >= 0 || nn || bs >= 0 || an || ev || rsd || cpd ? null : this.snow.near();
        const fp = mach || hm >= 0 || bs >= 0 || an || ev || rsd || cpd || rd ? null : this.fishing.prompt();
        this.hud.setPrompt(this.witnesses.near() ? this.witnesses.prompt() : mach ? this.machines.prompt(mach) : nn ? this.npcs.prompt(nn) : ctn ? this.townsfolk.prompt(ctn) : bs >= 0 ? this.transit.prompt(bs) : an ? this.animalPlay.prompt(an) : mnd ? this.mineWork.prompt(mnd) : tdd ? this.trade.prompt(tdd) : dvd ? this.isleAdventure.prompt(dvd) : jbd ? this.regionJobs.prompt(jbd) : cpd ? this.camping.prompt(cpd) : rsd ? this.residents.prompt(rsd) : rd ? this.snow.prompt(rd) : ev ? this.countryEvents.prompt(ev) : fp ? fp : hm >= 0 ? (this.hideouts.ownsHome(hm) ? bi('[F] Go home', '[F] 집에 들어가기') : `${bi('[F] Buy this house', '[F] 이 집 사기')} - $${Hideouts.HOME_PRICE.toLocaleString('en-US')}`) : this.nearestVehicle(3.2) ? t('ui.hint.enter_car') : null);
      }
    }
    else if (this.garageNear()) this.hud.setPrompt(bi('[F] Drive into the garage (or just drive on)', '[F] 차고에 들어가기 (싫으면 그냥 가세요)'));
    else if (this.driving && this.driving.ctrl.speed < 2.5 && this.stars === 0) this.hud.setPrompt(t('ui.hint.exit_car'));
    else this.hud.setPrompt(null);
  }

  /** Set by main: lowers the radio under sirens. */
  radioDuck: ((v: number) => void) | null = null;

  /** The car the player drives handles softly; in the city its top speed is lower, and the assist brakes when somebody is right ahead. */
  /** Seconds left of a police warning ("pull over"): standing still ends it, driving off turns it into a star. */
  warnT = 0;
  private pendingWake = '';
  private wetWarned = false;
  /** The scene of an accident the player caused: stopping beside it and owning up (a payment) wins back a little of the district's trust. */
  readonly roadBlocks = roadBlocks;
  crashScene: { x: number; z: number; fee: number; rep: number; t: number; still: number; who: 'person' | 'car' } | null = null;
  private accidentUpdate(dt: number): void {
    const a = this.crashScene, d = this.driving;
    roadBlocks.length = 0;
    if (!a) return;
    roadBlocks.push({ x: a.x, z: a.z });   // the street is held up while the scene stands; ending it (paying up, or the police taking over) clears the road
    a.t -= dt;
    // driving off from the scene is a hit-and-run: the other driver (or the people who saw it) report it
    const gone = !d || this.onFoot || Math.hypot(d.x - a.x, d.z - a.z) > 30;
    if (a.t <= 0 || (gone && a.t < 20)) {
      this.crashScene = null;
      if (d && !this.onFoot) {
        this.hud.toast(a.who === 'person' ? bi('You drove off: witnesses reported the hit-and-run.', '뺑소니: 목격자들이 신고했어요.') : bi('You drove off: the other driver reported you.', '도망갔어요: 상대 운전자가 신고했어요.'), 3000);
        this.reputation.add(a.x, a.z, -2);
        this.minorOffense(a.who === 'person' ? 14 : 9);
        this.recognised = { area: this.reputation.area(a.x, a.z), until: this.time + 240 };   // somebody who saw it may spot you again here
      }
      return;
    }
    if (gone) return;
    a.still = d.ctrl.speed < 2 ? a.still + dt : 0;
    if (a.still < 1.5) return;
    const fee = Math.min(this.cash, a.fee); this.cash -= fee; this.saveDirty = true; this.hud.setCash(this.cash);
    this.reputation.add(a.x, a.z, a.rep);
    this.coolHeat(a.who === 'person' ? 10 : 5);
    this.hud.toast(bi(`You stopped and made it right: $${fee}. People think better of you.`, `차를 세우고 책임졌어요: $${fee}. 사람들이 좋게 봐요.`), 3000);
    this.crashScene = null;
  }
  private warnStill = 0;
  /** A small offence (a bump, a smashed bin, a scrape with traffic): with a cop in sight it only earns a warning to stop, otherwise a little heat. */
  minorOffense(n: number): void {
    if (this.driving && !this.onFoot) this.driveStats.offences++;
    if (this.stars > 0 || this.state === 'dialog') { this.addHeat(n); return; }
    const d = this.driving;
    const seen = d && !this.onFoot && this.vehicles.some((v) => v.isPolice && v.ai !== 'wreck' && !v.ctrl.wrecked && Math.hypot(v.x - d.x, v.z - d.z) < 70);
    if (!seen) { this.addHeat(n); return; }
    if (this.warnT > 0) return;
    this.warnT = 12; this.warnStill = 0;
    this.hud.toast(bi('Police: pull over! Stop the car.', '경찰: 차를 세우세요! 정차하세요.'), 3000);
  }
  private parkT = new Map<number, number>();
  private parkCheckT = 0;
  /** Your parked cars: left by a hydrant or on a crosswalk for a minute earns a ticket ($60), for two minutes the car is towed back to the garage ($100). */
  private parkRules(dt: number): void {
    if (this.daily.active) return;
    this.parkCheckT -= dt; if (this.parkCheckT > 0) return;
    const step = 2; this.parkCheckT = step;
    const live = new Set<number>();
    for (const v of this.vehicles) {
      if (!v.owned || v === this.driving || v.ctrl.wrecked || v.isBike || v.ctrl.speed > 1) continue;
      let bad = false;
      for (const c of this.world.circles) if (!c.dead && c.smash?.type === 'hydrant' && Math.hypot(c.x - v.x, c.z - v.z) < 3.2) { bad = true; break; }
      if (!bad) for (const c of this.humans.crossings) {
        const dx = c.x1 - c.x0, dz = c.z1 - c.z0, l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((v.x - c.x0) * dx + (v.z - c.z0) * dz) / l2));
        if (Math.hypot(c.x0 + dx * t - v.x, c.z0 + dz * t - v.z) < 2.6) { bad = true; break; }
      }
      if (!bad) { this.parkT.delete(v.id); continue; }
      live.add(v.id);
      const t = (this.parkT.get(v.id) ?? 0) + step; this.parkT.set(v.id, t);
      if (t >= 60 && t < 60 + step) { const fee = Math.min(this.cash, 60); this.cash -= fee; this.saveDirty = true; this.hud.setCash(this.cash); this.hud.toast(bi(`Parking ticket: $${fee}. Not by a hydrant or on a crosswalk.`, `주차 위반 딱지: $${fee}. 소화전 옆이나 횡단보도에는 세우지 마세요.`), 3400); }
      if (t >= 120) {
        const fee = Math.min(this.cash, 100); this.cash -= fee; this.saveDirty = true; this.hud.setCash(this.cash);
        const g = this.nearestGarage(v.x, v.z), spot = this.freeSpot(g.x + 3.3, g.z + 10, 2.6);
        v.ctrl.reset(spot.x, spot.z, Math.PI); this.parkT.delete(v.id);
        this.hud.toast(bi(`Your car was towed to the garage: $${fee}.`, `차가 차고로 견인됐어요: $${fee}.`), 3600);
      }
    }
    for (const id of [...this.parkT.keys()]) if (!live.has(id)) this.parkT.delete(id);
  }

  /** After a hit-and-run: for four minutes a passer-by in that district can recognise you and call it in. */
  recognised: { area: string; until: number } | null = null;
  private recogUpdate(): void {
    const r = this.recognised; if (!r) return;
    if (this.time > r.until) { this.recognised = null; return; }
    const pl = this.humans.player, d = this.driving;
    const px = d && !this.onFoot ? d.x : pl.x, pz = d && !this.onFoot ? d.z : pl.z;
    if (this.state !== 'play' || this.inside || this.stars > 0 || this.reputation.area(px, pz) !== r.area) return;
    const h = this.humans.list.find((q) => q.active && q.role === Role.Civ && q.state === St.Walk && !q.named && Math.hypot(q.x - px, q.z - pz) < 7);
    if (!h) return;
    this.recognised = null;
    this.popups.spawn(h.x, 2.6, h.z, bi("That's the one who ran off!", '저 사람이 도망친 사람이에요!'), '#ff6b6b');
    this.minorOffense(12);
  }
  private warnUpdate(dt: number): void {
    if (this.warnT <= 0) return;
    const d = this.driving;
    if (!d || this.onFoot || this.stars > 0) { this.warnT = 0; return; }
    this.warnStill = d.ctrl.speed < 2 ? this.warnStill + dt : 0;
    if (this.warnStill > 1.5) {
      this.warnT = 0;
      const fine = Math.min(this.cash, 40); this.cash -= fine;
      this.hud.toast(bi(`Warning given, fine $${fine}. Drive carefully.`, `경고만 받았어요. 벌금 $${fine}. 조심히 운전하세요.`), 2600);
      return;
    }
    this.warnT -= dt;
    if (this.warnT <= 0) { this.warnT = 0; this.addHeat(35); }
  }

  private softDriving(dt: number): void {
    this.warnUpdate(dt);
    this.recogUpdate();
    this.parkRules(dt);
    this.accidentUpdate(dt);
    {
      const g = CarController.gripMul * CarController.roadMul;
      if (g < 0.9 && !this.wetWarned && this.driving && !this.onFoot) { this.wetWarned = true; this.hud.toast(bi('Slippery road: brake early and take it easy.', '길이 미끄러워요. 일찍 브레이크를 밟고 천천히 가세요.'), 3200); }
      else if (g > 0.97) this.wetWarned = false;
    }
    {
      const d = this.driving, w = this.world;
      if (d && !this.onFoot && !d.isBike && !d.ctrl.flight && !d.ctrl.boat && this.stars === 0 && d.ctrl.forwardSpeed > 5 && d.x > 0 && d.z > 0 && d.x < w.width && d.z < w.depth) {
        this.cleanDriveT += dt;
        this.driveStats.dist += d.ctrl.forwardSpeed * dt;
        if (this.cleanDriveT >= 60) {
          this.cleanDriveT = 0;
          const tip = this.mode === 'story' ? 5 : 25;
          this.addCash(tip, 'other');
          this.reputation.add(d.x, d.z, 1);
          this.popups.spawn(d.x, 3, d.z, bi(`Safe driving +$${tip}`, `안전운전 +$${tip}`), '#7ee0a0');
        }
      } else if (!d || this.onFoot) this.cleanDriveT = 0;
    }
    for (const v of this.vehicles) {
      const mine = settings.softDrive && v === this.driving && !v.isBike && !v.ctrl.flight && !v.ctrl.boat;
      v.ctrl.soft = mine;
      if (!mine) { v.ctrl.cityTarget = 1; v.ctrl.assist = 0; continue; }
      const w = this.world, inCity = v.x > 0 && v.z > 0 && v.x < w.width && v.z < w.depth && this.humans.lotNear(v.x, v.z)?.district !== 'forest';
      const wet = Math.min(1, CarController.gripMul * CarController.roadMul);   // rain, snow and ice: a slower town and a longer way to stop
      v.ctrl.cityTarget = inCity ? 0.72 * (0.78 + 0.22 * wet) : 1;
      // somebody right ahead (inside a narrow lane in front of the car, closer than it can stop in): the assist eases off the gas and brakes
      let assist = 0;
      const sp = v.ctrl.forwardSpeed;
      if (settings.driveAssist && sp > 5 && !this.input.nitro && !this.input.handbrake) {
        const fx = Math.sin(v.ctrl.heading), fz = Math.cos(v.ctrl.heading), reach = 4 + sp * sp / (26 * wet);
        const ahead = (x: number, z: number, r: number): boolean => { const dx = x - v.x, dz = z - v.z, along = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx); return along > 1 && along < reach && side < 1.5 + r; };
        for (const h of this.humans.list) if (h.active && h !== this.humans.player && h.state !== St.Dead && h.grounded && ahead(h.x, h.z, 0.4)) { assist = 1; break; }
        if (!assist) for (const o of this.vehicles) if (o !== v && !o.isBike && ahead(o.x, o.z, 1.2) && o.ctrl.speed < sp - 3) { assist = 0.8; break; }
      }
      v.ctrl.assist = assist;
    }
  }

  updateAudio(dt: number): void {
    const d = this.driving;
    this.street.updateAmbience(dt);
    let siren: number | null = null;
    for (const v of this.vehicles) {
      if (v.isPolice && (v.ai === 'police' || (v.ai === 'parked' && this.roadblocks.length))) {
        const dist = Math.hypot(v.x - this.focusX, v.z - this.focusZ);
        if (siren === null || dist < siren) siren = dist;
      }
    }
    this.radioDuck?.(this.stars > 0 || this.roadblocks.length ? (siren !== null && siren < 60 ? 0.25 : 0.6) : 1);
    this.audio.update(dt, {
      inCar: !!d && !this.onFoot,
      speedRatio: d ? Math.abs(d.ctrl.forwardSpeed) / d.ctrl.stats.maxSpeed : 0,
      throttle: this.input.throttle,
      slip: d && d.ctrl.drifting ? Math.min(1, Math.abs(d.ctrl.lateralSpeed) / 10) : 0,
      nitro: !!d && d.ctrl.nitroActive,
      kind: d ? d.kind : undefined,
      sirenDist: this.stars > 0 || this.roadblocks.length ? siren : null,
    });
  }

  readonly pushBlip = (x: number, z: number, color: string, flash = false, size = 4.5) => {
    if (this.blipCount >= this.blipPool.length) return;
    const b = this.blipPool[this.blipCount++];
    b.x = x; b.z = z; b.color = color; b.flash = flash; b.size = size;
    this.blips[this.blipCount - 1] = b;
  };

  private buildBlips(): void {
    this.blipCount = 0;
    for (const g of this.world.garages) this.pushBlip(g.x, g.z, '#3dff8a', false, 5);
    for (const st of this.transit.stops) this.pushBlip(st.x, st.z, '#6bd1ff', false, 3.5);
    for (const st of this.transit.stations) this.pushBlip(st.x, st.z, '#b072d6', false, 4);
    this.world.homes.forEach((h, i) => this.pushBlip(h.x, h.z, this.hideouts.ownsHome(i) ? '#ffd23a' : '#6bd1ff', false, 4.5));
    const side = this.sideOpen;
    if (side) this.gigs.blips(this.pushBlip);
    for (const r of this.interiors.rooms) if (!r.story && Math.hypot(r.door.x - this.focusX, r.door.z - this.focusZ) < 160) this.pushBlip(r.door.x, r.door.z, r.css, false, 4);
    if (this.hunter) this.pushBlip(this.hunter.x, this.hunter.z, '#ff9a3d', true, 5);
    if (!this.driving || this.driving.kind !== 'boat') for (const b of this.boats) this.pushBlip(b.x, b.z, '#35e0ff', false, 3.5);
    for (const m of this.escapes.markers()) this.pushBlip(m.x, m.z, '#ff9f3a', false, 4);
    if (side) {
      for (const m of this.truckHeist.markers()) this.pushBlip(m.x, m.z, m.color, m.flash, 5);
      for (const j of [this.paramedic, this.firefighter, this.patrol]) for (const m of j.markers()) this.pushBlip(m.x, m.z, m.color, m.flash, 5);
      for (const m of this.riots.markers()) this.pushBlip(m.x, m.z, '#ff4a4a', true, 5);
      for (const m of this.npcs.markers()) this.pushBlip(m.x, m.z, '#7fe0ff', true, 4.5);
      for (const m of this.townsfolk.markers()) this.pushBlip(m.x, m.z, '#7fe0ff', true, 4.5);
      for (const m of this.townlife.markers()) this.pushBlip(m.x, m.z, m.color, true, 4.5);
    }
    for (const t of this.thieves.markers()) this.pushBlip(t.x, t.z, '#ffe14d', true, 4.5);
    for (const m of [...this.incidents.markers(), ...this.foodTruck.markers(), ...this.photojobs.markers(), ...this.locks.markers(), ...this.cases.markers()]) this.pushBlip(m.x, m.z, m.color, m.flash, 4.5);
    for (const f of this.fires.markers()) this.pushBlip(f.x, f.z, '#ff8a2a', true, 4.5);
    for (const m of this.daily.markers()) this.pushBlip(m.x, m.z, m.color, m.flash, 6);
    for (const m of this.gangs.markers()) this.pushBlip(m.x, m.z, m.color, m.flash, 5.5);
    if (side) for (const m of this.festival.markers()) this.pushBlip(m.x, m.z, '#ff5db1', true, 5.5);
    if (side) for (const m of this.communityDay.markers()) this.pushBlip(m.x, m.z, '#ffd9a0', true, 5.5);
    if (side) for (const m of this.favours.markers()) this.pushBlip(m.x, m.z, '#9be3a5', true, 5.5);
    if (side) for (const m of this.busker.markers()) this.pushBlip(m.x, m.z, '#ffb84d', true, 5);
    if (side || this.story.deliveryStep()) for (const m of this.delivery.markers()) this.pushBlip(m.x, m.z, '#ff8fb8', m.flash, 5);
    if (side) {
      for (const m of this.race.markers()) this.pushBlip(m.x, m.z, m.color, m.flash, 5);
      for (const m of this.taxi.markers()) this.pushBlip(m.x, m.z, m.color, true, 5.5);
      for (const m of this.range.markers()) this.pushBlip(m.x, m.z, '#ff9a3d', m.active, m.active ? 5 : 4);
      for (const m of this.roofDash.markers()) this.pushBlip(m.x, m.z, '#4dd2ff', false, m.active ? 5.5 : 4);
      for (const m of this.sideQuests.markers()) this.pushBlip(m.x, m.z, m.color, true, 5);
      for (const m of this.errands.markers()) this.pushBlip(m.x, m.z, m.color, true, 5);
    }
    for (const m of this.valley.markers()) this.pushBlip(m.x, m.z, m.color, true, 5.5);
    for (const m of this.countrylife.markers()) this.pushBlip(m.x, m.z, m.color, true, 5.5);
    for (const m of this.explore.markers()) this.pushBlip(m.x, m.z, m.color, true, 4.5);
    for (const m of this.countryEvents.markers()) this.pushBlip(m.x, m.z, m.color, true, 5);
    for (const m of this.residents.markers()) this.pushBlip(m.x, m.z, m.color, true, 5);
    for (const m of this.regionJobs.markers()) this.pushBlip(m.x, m.z, m.color, true, 5);
    for (const m of this.isleAdventure.markers()) this.pushBlip(m.x, m.z, m.color, true, 5);
    for (const m of this.trade.markers()) this.pushBlip(m.x, m.z, m.color, true, 5);
    for (const m of this.desertRace.markers()) this.pushBlip(m.x, m.z, m.color, true, 5);
    for (const m of this.sky.markers()) this.pushBlip(m.x, m.z, m.color, false, 4);
    this.pickups.forEach((type, x, z) => { if (Math.hypot(x - this.focusX, z - this.focusZ) < 90 && type !== 'cash') this.pushBlip(x, z, Pickups.color(type), false, 3); });
    this.story.blips(this.pushBlip);
    const way = this.today.goal();
    if (way) this.pushBlip(way.x, way.z, '#8dff7a', true, 6.5);
    for (let i = 0; i < this.collectibles.total; i++) {
      if (this.collectibles.isCollected(i)) continue;
      const sp = this.collectibles.spot(i);
      if (Math.hypot(sp.x - this.focusX, sp.z - this.focusZ) < 110) this.pushBlip(sp.x, sp.z, '#ffe27a', false, 3.2);
    }
    for (const v of this.vehicles) {
      if (v.isPolice && !v.ctrl.wrecked && (v.ai === 'police' || v.ai === 'parked')) this.pushBlip(v.x, v.z, '#ff2a3a', true, 4.5);
    }
  }
}
