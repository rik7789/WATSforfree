// Curated service references, not dated events or claims that a service is open.
export interface RegularProgram {
  id:string;
  title:string;
  campus:string;
  kind:'meal'|'groceries';
  price:string;
  cadence:string;
  schedule:string;
  location:string;
  mapsQuery:string;
  description:string;
  eligibility:string;
  sourceUrl:string;
  supportingUrl?:string;
  checkedOn:string;
  reviewAfter:string;
  break?:{from:string;through:string;note:string};
}

export const REGULAR_PROGRAMS:RegularProgram[]=[
  {
    id:'bomber-pwyc',title:'The Bomber — Pay-What-You-Can Meals',campus:'UWaterloo',kind:'meal',
    price:'Pay what you can',cadence:'Weekdays',
    schedule:'Monday–Friday from 10:30 a.m., excluding holidays. Meals last until supplies run out.',
    location:'The Bomber, Student Life Centre',
    mapsQuery:'The Bomber, Student Life Centre, University of Waterloo, Waterloo, Ontario',
    description:'Ready-to-eat meals for students who need food support. Choose the amount you can afford at the self-serve kiosk.',
    eligibility:'For University of Waterloo undergraduates. Bring your WatCard for pickup.',
    sourceUrl:'https://wusa.ca/services/student-supports/pwyc/',
    checkedOn:'2026-12-30',reviewAfter:'2027-01-13',
    break:{from:'2026-12-12',through:'2027-01-10',note:'Winter break: unavailable December 12–January 10. WUSA has announced continuation in Winter 2027; confirm the latest service dates.'},
  },
  {
    id:'weekly-distro',title:'Free Weekly Distro',campus:'Laurier & Luther',kind:'groceries',
    price:'Free',cadence:'Thursdays',schedule:'Thursdays, 12:30–4:30 p.m. Confirm holiday and term-break hours before visiting.',
    location:'Luther, room MLU103, first floor near the elevators',
    mapsQuery:'Martin Luther University College, Wilfrid Laurier University, Waterloo, Ontario',
    description:'Groceries and essentials from LSPIRG and Luther for Laurier and Luther students experiencing food insecurity.',
    eligibility:'Bring your Laurier OneCard and shopping bags. Donations are optional.',
    sourceUrl:'https://luther.wlu.ca/current-students/student-life/distro.html',
    supportingUrl:'https://www.lspirg.org/what-is-distro',
    checkedOn:'2026-12-30',reviewAfter:'2027-01-13',
  },
];

export function regularProgramStatus(program:RegularProgram,asOf:number){
  const date=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(asOf));
  const fresh=date>=program.checkedOn&&date<=program.reviewAfter;
  const onBreak=fresh&&!!program.break&&date>=program.break.from&&date<=program.break.through;
  return {fresh,onBreak,label:onBreak?'On winter break':fresh?'Confirm this week’s availability':'Check the latest schedule'};
}
