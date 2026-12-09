import { CHARACTERS, type CharacterId } from '../../shared/characters';
import { Character } from './Character';

type Props = {
  shirt: string;
  current: CharacterId;
  onPick: (id: CharacterId) => void;
  onClose: () => void;
};

export const CharacterPicker = ({ shirt, current, onPick, onClose }: Props) => (
  <div className="fixed inset-0 z-50 overflow-y-auto bg-cream/95 px-4 py-4">
    <div className="mx-auto flex max-w-md flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-3xl text-orange outlined">Choose your puller</h2>
        <button onClick={onClose} className="chunky bg-white px-3 py-1 text-xl ![box-shadow:0_3px_0_#1B2A49]">
          ✕
        </button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {CHARACTERS.map((c) => (
          <button
            key={c.id}
            onClick={() => onPick(c.id)}
            className={`chunky flex flex-col items-center bg-white px-2 pb-2 pt-1 ${
              c.id === current ? 'ring-4 ring-orange ring-offset-2 ring-offset-cream' : ''
            }`}
          >
            <Character id={c.id} shirt={shirt} className="h-28 w-auto" />
            <span className="text-xl leading-none">{c.name}</span>
            <span className="mt-1 font-sans text-[11px] font-bold leading-tight text-navy/70">{c.tagline}</span>
            <span className="mt-1.5 w-full rounded-lg bg-navy px-1.5 py-1 text-cream">
              <span className="block text-sm leading-none">
                {c.power.emoji} {c.power.name}
              </span>
              <span className="mt-0.5 block font-sans text-[10px] font-bold leading-tight text-cream/80">{c.power.desc}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  </div>
);
