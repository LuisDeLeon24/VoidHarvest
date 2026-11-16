import Image from "next/image";
import { Reveal } from "@/components/landing/Reveal";
import { SectionHeading } from "@/components/landing/SectionHeading";
import { Icon, type IconName } from "@/components/ui/Icon";
import { cn } from "@/lib/utils";

type ChallengeRow = {
  icon: IconName;
  title: string;
  body: string;
  image: { src: string; alt: string; position: string; credit: string; href: string };
};

const challenges: ChallengeRow[] = [
  {
    icon: "environment",
    title: "The seasons are harder to read",
    body: "Rain arrives late, stops early or comes in a few heavy storms. Rules of thumb that worked for years are less reliable.",
    image: {
      src: "/images/challenge/storm-over-field.jpg",
      alt: "Heavy clouds gathering over a green crop field",
      position: "50% 55%",
      credit: "Javier Garcia Chavez, Unsplash",
      href: "https://unsplash.com/photos/vast-green-field-under-a-dramatic-cloudy-sky-4uTaNeCMYVI",
    },
  },
  {
    icon: "layers",
    title: "The soil hides what matters",
    body: "Moisture 30 cm down decides if roots survive a dry spell, yet you cannot see it from the surface or from space.",
    image: {
      src: "/images/challenge/soil-in-hands.jpg",
      alt: "A hand letting dark soil fall back into a wheelbarrow",
      position: "40% 62%",
      credit: "Zoe Schaeffer, Unsplash",
      href: "https://unsplash.com/photos/person-in-yellow-jacket-holding-black-soil-c3rmcDjVDbc",
    },
  },
  {
    icon: "metrics",
    title: "The data is scattered and technical",
    body: "Satellite products exist, but they come in formats and units made for scientists, not for the person choosing what to plant.",
    image: {
      src: "/images/challenge/earth-from-orbit.jpg",
      alt: "Earth seen from space, with Africa under swirling clouds",
      position: "50% 50%",
      credit: "NASA, via Unsplash",
      href: "https://unsplash.com/photos/earth-with-clouds-above-the-african-continent-vhSz50AaFAs",
    },
  },
];

/**
 * Editorial and flat: three panoramic rows (image right, left, right). No cards, no raised surfaces.
 * Photos are free to use under the Unsplash licence; the credit sits under each one.
 */
export function Challenge() {
  return (
    <section aria-labelledby="challenge-title" className="scroll-section bg-surface-base py-24 md:py-36">
      <div className="mx-auto max-w-7xl px-5">
        <SectionHeading
          id="challenge-title"
          eyebrow="The challenge"
          title="Farmers decide with too little information"
          intro="Choosing a rotation is a bet on rain, soil and prices. Better information would make it a smaller bet."
          className="mb-16 md:mb-24"
        />
        <ul className="flex flex-col gap-16 md:gap-28">
          {challenges.map((c, i) => {
            const imageRight = i % 2 === 0;
            return (
              <li key={c.title}>
                <Reveal>
                  <div className="grid items-center gap-7 md:grid-cols-12 md:gap-12">
                    <div className={cn("md:col-span-4", imageRight ? "md:order-1" : "md:order-2")}>
                      <Icon name={c.icon} className="h-6 w-6 text-harvest" />
                      <p className="mt-5 text-[11.5px] uppercase tracking-[0.14em] text-ink-muted">0{i + 1}</p>
                      <h3 className="mt-2 text-[26px] font-light leading-snug text-ink md:text-[30px]">{c.title}</h3>
                      <p className="mt-4 max-w-md text-[16px] leading-relaxed text-ink-soft">{c.body}</p>
                    </div>
                    <figure className={cn("md:col-span-8", imageRight ? "md:order-2" : "md:order-1")}>
                      <div className="relative aspect-[16/8] overflow-hidden rounded-md bg-ink">
                        <Image
                          src={c.image.src}
                          alt={c.image.alt}
                          fill
                          sizes="(min-width: 1280px) 780px, (min-width: 768px) 62vw, 100vw"
                          className="object-cover"
                          style={{ objectPosition: c.image.position }}
                        />
                      </div>
                      <figcaption className="mt-2 text-[11.5px] text-ink-muted">
                        Photo:{" "}
                        <a href={c.image.href} target="_blank" rel="noreferrer" className="focus-ring rounded-sm underline underline-offset-2 hover:text-ink">
                          {c.image.credit}
                        </a>
                      </figcaption>
                    </figure>
                  </div>
                </Reveal>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
