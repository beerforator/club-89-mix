import { useState } from "react";
import type { State } from "../domain";
import { demoParticipants } from "../progress";
import { Action, Avatar, Photo, Title, go } from "../ui";
import { RegionPin } from "./region-score";

// The public posts are fixtures. Personal photos stay on the device.
const samples = [
  { author: demoParticipants[2], title: "Канал Грибоедова", location: "Санкт-Петербург", image: "/images/demo-visits/griboyedov.jpg" },
  { author: demoParticipants[0], title: "Вулканы Камчатки", location: "Камчатский край", image: "/images/covers/volcano.webp" },
  { author: demoParticipants[1], title: "Золотой мост", location: "Владивосток", image: "/images/city-3.webp" },
  { author: demoParticipants[6], title: "Берег Тихого океана", location: "Приморский край", image: "/images/covers/sea.webp" },
  { author: demoParticipants[5], title: "Северное сияние", location: "Заполярье", image: "/images/figma/northern-lights.webp" },
  { author: demoParticipants[3], title: "Горное озеро", location: "Алтай", image: "/images/figma/lake.webp" },
  { author: demoParticipants[4], title: "Смоленская крепостная стена", location: "Смоленск", image: "/images/city-0.webp" },
];

export function Feed({ s }: { s: State }) {
  const [friends, setFriends] = useState(false);
  const posts = friends ? samples.filter(({author}) => author.friend) : samples;
  return <>
    <Title title="Лента" />
    <div className="photo-tabs feed-tabs" role="group" aria-label="Публикации">
      <button aria-pressed={!friends} onClick={() => setFriends(false)}>Все участники</button>
      <button aria-pressed={friends} onClick={() => setFriends(true)}>Мои друзья</button>
    </div>
    {friends && !s.profile ? (
      <div className="guest-card">
        <p>Заполните анкету, чтобы видеть фотографии друзей</p>
        <Action onClick={() => go("/register?next=/feed")}>Стать участником</Action>
      </div>
    ) : (
      <div className="feed-posts">
        {posts.map(({ title, location, author, image }) => (
          <article className="feed-post" key={image}>
            <Photo image={image} name={title} />
            <div className="feed-caption">
              <Avatar className="feed-avatar" person={author.id} />
              <div>
                <h2>{author.name}</h2>
                <p><RegionPin /><span>{title}, {location}</span></p>
              </div>
            </div>
          </article>
        ))}
      </div>
    )}
  </>;
}
