import { useState } from "react";
import type { State } from "../domain";
import { demoParticipants } from "../progress";
import { Avatar, Photo, Title } from "../ui";
import { PhotoCollection } from "./profile";
import { RegionPin } from "./region-score";

// The public posts are fixtures. Personal photos stay on the device.
const samples = [
  { author: demoParticipants[4], title: "Смоленская крепостная стена", location: "Смоленск", image: "/images/city-0.webp" },
  { author: demoParticipants[2], title: "Канал Грибоедова", location: "Санкт-Петербург", image: "/images/demo-visits/griboyedov.jpg" },
  { author: demoParticipants[1], title: "Золотой мост", location: "Владивосток", image: "/images/city-3.webp" },
  { author: demoParticipants[5], title: "Северное сияние", location: "Заполярье", image: "/images/figma/northern-lights.webp" },
  { author: demoParticipants[0], title: "Вулканы Камчатки", location: "Камчатский край", image: "/images/covers/volcano.webp" },
  { author: demoParticipants[6], title: "Берег Тихого океана", location: "Приморский край", image: "/images/covers/sea.webp" },
  { author: demoParticipants[3], title: "Горное озеро", location: "Алтай", image: "/images/figma/lake.webp" },
];

type FeedProps = { s: State; demo?: boolean };

function AllPhotos({ s, demo }: FeedProps) {
  const self = { id: "self", name: [s.profile?.firstName, s.profile?.lastName].filter(Boolean).join(" ") };
  const mine = s.profile ? s.checkins.slice().reverse() : [];
  const places = new Map(s.places.map((place) => [place.id, place]));
  const posts = mine.map((visit) => {
    const place = places.get(visit.placeId);
    const title = place?.name || "Фото посещения";
    return {
      id: visit.id, author: self, image: visit.photo,
      title, location: place?.city && !title.includes(place.city) ? place.city : place?.region || "",
    };
  });
  const ownImages = new Set(posts.map((post) => post.image));
  samples.filter((post) => !ownImages.has(post.image)).forEach((post, index) => {
    posts.splice(index * 2, 0, { ...post, id: post.image });
  });

  return <div className="feed-posts">
    {posts.map(({ id, title, location, author, image }) => (
      <article className="feed-post" key={id} data-own={author === self || undefined}>
        <Photo image={image} name={title} />
        <div className="feed-caption">
          <Avatar className="feed-avatar" person={author === self && !demo ? undefined : author.id} />
          <div>
            <h2>{author.name}</h2>
            <p><RegionPin /><span>{title}{location && location !== title && `, ${location}`}</span></p>
          </div>
        </div>
      </article>
    ))}
  </div>;
}

export function Feed({ s, demo }: FeedProps) {
  const [own, setOwn] = useState(false);
  return <>
    <Title title="Лента" />
    <div className="photo-tabs feed-tabs" role="group" aria-label="Фотографии">
      <button aria-pressed={!own} onClick={() => setOwn(false)}>Все фото</button>
      <button aria-pressed={own} onClick={() => setOwn(true)}>Мои фото</button>
    </div>
    {own ? <PhotoCollection s={s} /> : <AllPhotos s={s} demo={demo} />}
  </>;
}
