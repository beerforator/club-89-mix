import { describe, expect, it } from "vitest";
import { initialState } from "./data";
import { emptyProfile, type Checkin } from "./domain";
import { regionScore } from "./region-score";

const visit = (placeId:string,points=25,id=placeId):Checkin => ({id,placeId,points,date:"2024-01-01",photo:"synthetic"});
describe("region scores",()=>{
  it("counts each published place once and respects the recorded award",()=>{
    const s=initialState(); s.profile={...emptyProfile};
    s.checkins=[visit("p2-0",17),visit("p2-0",25,"repeat"),visit("p1-0")];
    const before=structuredClone(s);
    expect(regionScore(s,"59")).toMatchObject({earned:17,maximum:42,complete:false});
    expect(s).toEqual(before);
    s.checkins.push(visit("p2-1"));
    expect(regionScore(s,"59")).toMatchObject({earned:42,maximum:42,complete:true});
    s.places.find(p=>p.id==="p2-1")!.published=false;
    expect(regionScore(s,"59")).toMatchObject({earned:17,maximum:17,complete:true});
  });
  it("separates Moscow and the oblast and never completes an empty region",()=>{
    const s=initialState(); s.profile={...emptyProfile}; s.checkins=[visit("club-arkhangelskoye")];
    expect(regionScore(s,"50")).toMatchObject({earned:25,maximum:25,complete:true});
    expect(regionScore(s,"77")).toMatchObject({earned:0,maximum:50,complete:false});
    expect(regionScore(s,"01")).toMatchObject({earned:0,maximum:0,complete:false});
    s.profile=null; expect(regionScore(s,"50")).toMatchObject({earned:0,maximum:25,complete:false});
  });
});
