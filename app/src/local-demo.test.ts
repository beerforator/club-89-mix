import { describe, it, expect } from "vitest";
import { initialState } from "./data";
import { emptyProfile, stats } from "./domain";
import { LocalDemo, allowLocalDemo } from "./local-demo";
describe("M040 isolated local demonstration",()=>{
  it("enables the public demo only on the designated Render site outside VK",()=>{
    expect(allowLocalDemo(false,"local","club-89-mix.onrender.com")).toBe(true);
    expect(allowLocalDemo(false,"vk","club-89-mix.onrender.com")).toBe(false);
    expect(allowLocalDemo(false,"local","other.onrender.com")).toBe(false);
  });
  it("otherwise requires a local development server outside VK",()=>{
    expect(allowLocalDemo(true,"local","127.0.0.1")).toBe(true);
    for(const args of [[false,"local","localhost"],[true,"vk","localhost"],[true,"local","example.com"]] as const)expect(allowLocalDemo(args[0],args[1],args[2])).toBe(false);
  });
  it("starts untouched, hides every personal field for a guest, restores the original after memory writes",()=>{
    const original=initialState();original.profile={...emptyProfile,firstName:"Исходный",lastName:"Участник"};original.steps={r0:1};original.favorites=["p0-0"];original.checkins=[{id:"old",placeId:"p0-0",date:"2024-01-01",photo:"synthetic",points:17}];original.proposals=[{id:"proposal",name:"Тест",city:"Тест",description:"",lat:0,lon:0,photo:"",status:"pending",reason:""}];
    const before=structuredClone(original),demo=new LocalDemo();expect(demo.active).toBe(false);
    const guest=demo.select("guest",original);expect(guest).toMatchObject({profile:null,steps:{},favorites:[],checkins:[],proposals:[],pointLedger:[],awards:[]});
    demo.write({...guest,steps:{r0:1},profile:{...emptyProfile,firstName:"Демо"}});
    expect(demo.select("participant",guest)).toEqual(before);expect(original).toEqual(before);
    const participant=demo.select("participant",guest);participant.profile!.firstName="Изменение в памяти";demo.write(participant);
    expect(demo.select("participant",guest)).toEqual(before);expect(original).toEqual(before);
  });
  it("creates a separate synthetic participant when the original has no profile",()=>{
    const original=initialState(),before=structuredClone(original),demo=new LocalDemo();const p=demo.select("participant",original);expect(p.profile).toMatchObject({firstName:"Константин",lastName:"Константинов"});expect(original).toEqual(before);
    demo.write({...p,steps:{r2:1}});expect(demo.select("guest",p).steps).toEqual({});expect(original).toEqual(before);
  });
});

describe("M049 filled local session", () => {
  it("opens a repeatable 20-region sample in a new browser or after onboarding", () => {
    for (const onboarded of [false,true]) {
      const original={...initialState(),onboarded}, before=structuredClone(original);
      const demo=new LocalDemo(), sample=demo.start(original,"");
      expect(sample.onboarded).toBe(true); expect(demo.mode).toBe("filled");
      expect(stats(sample)).toEqual({points:525,regions:20,places:21,routes:2});
      expect(sample.awards).toHaveLength(3); expect(sample.pointLedger).toHaveLength(21);
      expect(new Set(sample.checkins.map(c=>c.placeId)).size).toBe(21);
      expect(new Set(sample.checkins.map(c=>c.photo)).size).toBe(21);
      expect(sample.checkins.every(c=>c.photo.startsWith("/images/") && sample.places.some(p=>p.id===c.placeId && p.published))).toBe(true);
      expect(sample.steps.r1).toBe(1); expect(sample.checkins.some(c=>c.placeId==="p1-1")).toBe(false);
      expect(new LocalDemo().start(original,"")).toEqual(sample); expect(original).toEqual(before);
    }
  });
  it("leaves writable starts, saved profiles and guest history alone; never merges with the sample", () => {
    const original=initialState();
    const demo=new LocalDemo(); expect(demo.start(original,"?demo=off")).toBe(original);expect(demo.active).toBe(false);
    original.favorites=["p3-0"];expect(demo.start(original,"")).toBe(original);
    original.profile={...emptyProfile,firstName:"Тест"};
    const saved=structuredClone(original);expect(demo.start(original,"")).toBe(original);
    const filled=demo.select("filled",original);expect(filled.favorites).toEqual([]);
    const guest=demo.select("guest",filled);expect(stats(guest).points).toBe(0);expect(guest.steps).toEqual({});
    expect(demo.select("participant",guest)).toEqual(saved);expect(original).toEqual(saved);
  });
});

it("M051 roles are isolated and the blank and foreign examples contain no progress",()=>{
  const original=initialState();original.profile={...emptyProfile,firstName:"Исходная"};original.steps={r1:1};
  const before=structuredClone(original),demo=new LocalDemo();
  const sample=demo.select("filled",original);
  expect(stats(sample).points).toBe(525);
  const blank=demo.select("blank",sample);
  expect(blank.profile?.consent).toBe(false);expect(stats(blank).points).toBe(0);
  const foreign=demo.select("foreign",blank);
  expect(foreign).toMatchObject({profile:null,steps:{},checkins:[],awards:[],pointLedger:[],favorites:[],proposals:[]});
  expect(demo.mode).toBe("foreign");expect(original).toEqual(before);
});
