import { chasePairFor } from '../../lib/chase';
import type { AnimalId, PixelCharacter, PixelPet, PixelWorld } from '../../types';

const skinColors: Record<string, string> = {
  sand: '#E7BC8E', olive: '#C98D58', rose: '#F0B6A6', deep: '#7B4C36',
};
const hairColors: Record<string, string> = {
  dark: '#35251F', brown: '#7A4B2C', auburn: '#A65232', blonde: '#D2A83C',
  black: '#1C1B21', pastelPink: '#E9A8C4', oceanBlue: '#3E7FA6', silver: '#C6CBD3',
};
const outfitColors: Record<string, string> = {
  hoodie: '#1C7868', tee: '#6E8FB5', labcoat: '#E9F1F0', sporty: '#C35E3A',
  starcloak: '#5C4C8C', dress: '#C46A8A', vest: '#56708C', sundress: '#E0A943',
  plaid: '#A6533F', overalls: '#4E7A9A', kimono: '#8C6A9E', raincoat: '#D7B23A',
  royalRobe: '#6A3C7C', auroraDress: '#4FA8A0',
};
const shoeColors: Record<string, string> = {
  sneakers: '#F4F1E8', boots: '#6B4A36', sandals: '#C79560', hightops: '#C45D52',
  heels: '#3B2F45', slippers: '#E7B7C4',
};
const petColors: Record<AnimalId, string> = {
  cat: '#8B95A0', dog: '#B98A60', fox: '#D5793E', rabbit: '#D8C3D8',
  mouse: '#A9A6A0', snake: '#6B9A5C', other: '#A996CC',
};
const ink = '#243A3C';

/** Original block-art, drawn locally from saved IDs. No images or third parties. */
function PixelBody({ character }: { character: PixelCharacter }) {
  const skin = skinColors[character.skin] ?? skinColors.sand;
  const outfit = outfitColors[character.outfit] ?? outfitColors.hoodie;
  const hair = hairColors[character.hairColor ?? 'dark'] ?? hairColors.dark;
  const hairShape = (() => {
    switch (character.hair) {
      case 'curly': return <>
        <rect x="28" y="12" width="10" height="10" fill={hair} />
        <rect x="44" y="9" width="10" height="10" fill={hair} />
        <rect x="58" y="13" width="10" height="10" fill={hair} />
        <rect x="26" y="18" width="44" height="10" fill={hair} />
      </>;
      case 'bun': return <>
        <rect x="40" y="6" width="16" height="14" fill={hair} />
        <rect x="28" y="17" width="40" height="12" fill={hair} />
      </>;
      case 'wave': return <>
        <rect x="26" y="14" width="44" height="10" fill={hair} />
        <rect x="22" y="22" width="12" height="20" fill={hair} />
        <rect x="62" y="22" width="12" height="16" fill={hair} />
      </>;
      case 'long': return <>
        <rect x="26" y="14" width="44" height="12" fill={hair} />
        <rect x="23" y="22" width="10" height="30" fill={hair} />
        <rect x="63" y="22" width="10" height="30" fill={hair} />
        <rect x="27" y="34" width="6" height="14" fill={hair} />
        <rect x="63" y="34" width="6" height="14" fill={hair} />
      </>;
      case 'ponytail': return <>
        <rect x="28" y="14" width="40" height="13" fill={hair} />
        <rect x="64" y="18" width="8" height="24" fill={hair} />
        <rect x="68" y="36" width="8" height="12" fill={hair} />
      </>;
      case 'braids': return <>
        <rect x="28" y="14" width="40" height="13" fill={hair} />
        <rect x="23" y="22" width="9" height="8" fill={hair} />
        <rect x="64" y="22" width="9" height="8" fill={hair} />
        <rect x="21" y="30" width="8" height="8" fill={hair} />
        <rect x="67" y="30" width="8" height="8" fill={hair} />
        <rect x="20" y="38" width="7" height="8" fill={hair} />
        <rect x="69" y="38" width="7" height="8" fill={hair} />
        <rect x="20" y="46" width="6" height="5" fill="#E9A8C4" />
        <rect x="70" y="46" width="6" height="5" fill="#E9A8C4" />
      </>;
      case 'pixie': return <>
        <rect x="27" y="13" width="42" height="12" fill={hair} />
        <rect x="27" y="22" width="8" height="10" fill={hair} />
        <rect x="60" y="20" width="10" height="8" fill={hair} />
        <rect x="32" y="11" width="10" height="4" fill={hair} />
      </>;
      case 'spacebuns': return <>
        <rect x="24" y="5" width="12" height="12" fill={hair} />
        <rect x="60" y="5" width="12" height="12" fill={hair} />
        <rect x="28" y="14" width="40" height="13" fill={hair} />
        <rect x="24" y="17" width="10" height="8" fill={hair} />
        <rect x="62" y="17" width="10" height="8" fill={hair} />
      </>;
      case 'wolfcut': return <>
        <rect x="27" y="12" width="42" height="12" fill={hair} />
        <rect x="24" y="20" width="9" height="16" fill={hair} />
        <rect x="63" y="20" width="9" height="16" fill={hair} />
        <rect x="30" y="22" width="6" height="20" fill={hair} />
        <rect x="60" y="22" width="6" height="20" fill={hair} />
        <rect x="36" y="20" width="5" height="10" fill={hair} />
        <rect x="55" y="20" width="5" height="10" fill={hair} />
      </>;
      default: return <rect x="28" y="14" width="40" height="14" fill={hair} />;
    }
  })();
  const accessory = (() => {
    switch (character.accessory) {
      case 'glasses': return <>
        <rect x="31" y="36" width="14" height="7" fill="none" stroke={ink} strokeWidth="2" />
        <rect x="51" y="36" width="14" height="7" fill="none" stroke={ink} strokeWidth="2" />
        <rect x="45" y="38" width="6" height="2" fill={ink} />
      </>;
      case 'scarf': return <>
        <rect x="32" y="56" width="32" height="7" fill="#B85245" />
        <rect x="58" y="60" width="7" height="18" fill="#B85245" />
      </>;
      case 'headphones': return <>
        <rect x="30" y="22" width="36" height="5" fill={ink} />
        <rect x="28" y="26" width="6" height="12" fill={ink} />
        <rect x="62" y="26" width="6" height="12" fill={ink} />
        <rect x="29" y="29" width="3" height="7" fill="#1C7868" />
        <rect x="64" y="29" width="3" height="7" fill="#1C7868" />
      </>;
      case 'crown': return <>
        <rect x="34" y="4" width="28" height="7" fill="#E0A92B" />
        <rect x="34" y="1" width="6" height="6" fill="#E0A92B" />
        <rect x="45" y="0" width="6" height="7" fill="#E0A92B" />
        <rect x="56" y="1" width="6" height="6" fill="#E0A92B" />
      </>;
      case 'beret': return <>
        <rect x="28" y="8" width="38" height="8" rx="3" fill="#B85245" />
        <rect x="44" y="5" width="6" height="5" fill="#B85245" />
      </>;
      case 'flowerCrown': return <>
        <rect x="32" y="7" width="5" height="5" fill="#E9A8C4" />
        <rect x="40" y="4" width="5" height="5" fill="#F4D36B" />
        <rect x="48" y="6" width="5" height="5" fill="#E9A8C4" />
        <rect x="56" y="5" width="5" height="5" fill="#F4D36B" />
        <rect x="60" y="8" width="5" height="5" fill="#E9A8C4" />
      </>;
      case 'catEars': return <>
        <path d="M30 18 L32 4 L44 14 Z" fill={hair} stroke={ink} strokeWidth="1.5" />
        <path d="M64 18 L62 4 L50 14 Z" fill={hair} stroke={ink} strokeWidth="1.5" />
        <path d="M33 15 L34 8 L40 13 Z" fill="#E9A8C4" />
        <path d="M61 15 L60 8 L54 13 Z" fill="#E9A8C4" />
      </>;
      default: return null;
    }
  })();
  const isFemale = character.type === 'female';
  const isMale = character.type === 'male';
  const dress = ['dress', 'sundress', 'auroraDress'].includes(character.outfit);
  const vest = character.outfit === 'vest';
  const shoe = shoeColors[character.shoes ?? 'sneakers'] ?? shoeColors.sneakers;
  const handX = isFemale ? 68 : 70;
  const handheld = (() => {
    switch (character.handheld) {
      case 'book': return <>
        <rect x={handX} y="74" width="17" height="22" fill="#B85245" />
        <rect x={handX + 2} y="76" width="13" height="18" fill="#F4E7D0" />
        <rect x={handX + 4} y="80" width="9" height="2" fill="#A9C3C2" />
        <rect x={handX + 4} y="85" width="9" height="2" fill="#A9C3C2" />
      </>;
      case 'pencil': return <>
        <rect x={handX + 5} y="68" width="4" height="26" fill="#E0A92B" />
        <rect x={handX + 5} y="68" width="4" height="4" fill="#9B5E4E" />
        <rect x={handX + 5} y="94" width="4" height="3" fill={ink} />
      </>;
      case 'mug': return <>
        <rect x={handX + 1} y="76" width="14" height="16" fill="#E9F1F0" />
        <rect x={handX + 15} y="80" width="4" height="8" fill="#E9F1F0" />
        <rect x={handX + 3} y="80" width="10" height="3" fill="#B85245" />
      </>;
      case 'trophy': return <>
        <rect x={handX + 1} y="72" width="14" height="12" fill="#E0A92B" />
        <rect x={handX + 4} y="84" width="8" height="4" fill="#E0A92B" />
        <rect x={handX} y="88" width="16" height="4" fill="#B88732" />
      </>;
      case 'tablet': return <>
        <rect x={handX} y="72" width="18" height="24" rx="2" fill={ink} />
        <rect x={handX + 2} y="75" width="14" height="18" fill="#A9D4D0" />
        <rect x={handX + 5} y="79" width="8" height="2" fill="#4E8B8A" />
        <rect x={handX + 5} y="84" width="6" height="2" fill="#4E8B8A" />
      </>;
      case 'lantern': return <>
        <rect x={handX + 2} y="72" width="12" height="4" fill="#6E6A63" />
        <rect x={handX} y="76" width="16" height="16" fill="#F4D36B" opacity=".9" />
        <rect x={handX} y="76" width="3" height="16" fill="#B88732" />
        <rect x={handX + 13} y="76" width="3" height="16" fill="#B88732" />
        <rect x={handX + 3} y="80" width="10" height="8" fill="#FFF3B8" />
      </>;
      default: return null;
    }
  })();
  const body = (() => {
    if (dress) return <>
      <rect x="34" y="54" width="28" height="22" fill={outfit} />
      <rect x="24" y="56" width="8" height="26" fill={outfit} />
      <rect x="64" y="56" width="8" height="26" fill={outfit} />
      <rect x="24" y="82" width="8" height="6" fill={skin} />
      <rect x="64" y="82" width="8" height="6" fill={skin} />
      <rect x="38" y="70" width="20" height="4" fill="#F4D36B" />
      <rect x="26" y="74" width="44" height="10" fill={outfit} />
      <rect x="22" y="84" width="52" height="12" fill={outfit} />
      <rect x="36" y="96" width="10" height="20" fill="#334D5E" />
      <rect x="50" y="96" width="10" height="20" fill="#334D5E" />
      <rect x="33" y="116" width="16" height="8" fill="#22323B" />
      <rect x="47" y="116" width="16" height="8" fill="#22323B" />
    </>;
    if (isFemale) return <>
      <rect x="34" y="54" width="28" height="32" fill={outfit} />
      <rect x="24" y="56" width="8" height="28" fill={outfit} />
      <rect x="64" y="56" width="8" height="28" fill={outfit} />
      <rect x="24" y="84" width="8" height="8" fill={skin} />
      <rect x="64" y="84" width="8" height="8" fill={skin} />
      <rect x="36" y="86" width="10" height="30" fill="#334D5E" />
      <rect x="50" y="86" width="10" height="30" fill="#334D5E" />
      <rect x="33" y="116" width="16" height="8" fill="#22323B" />
      <rect x="47" y="116" width="16" height="8" fill="#22323B" />
    </>;
    if (isMale) return <>
      <rect x="28" y="54" width="40" height="36" fill={outfit} />
      <rect x="20" y="56" width="8" height="30" fill={outfit} />
      <rect x="68" y="56" width="8" height="30" fill={outfit} />
      <rect x="20" y="84" width="8" height="8" fill={skin} />
      <rect x="68" y="84" width="8" height="8" fill={skin} />
      <rect x="32" y="90" width="14" height="26" fill="#334D5E" />
      <rect x="50" y="90" width="14" height="26" fill="#334D5E" />
      <rect x="29" y="116" width="18" height="8" fill="#22323B" />
      <rect x="49" y="116" width="18" height="8" fill="#22323B" />
    </>;
    return <>
      <rect x="30" y="54" width="36" height="36" fill={outfit} />
      <rect x="22" y="56" width="8" height="30" fill={outfit} />
      <rect x="66" y="56" width="8" height="30" fill={outfit} />
      <rect x="22" y="84" width="8" height="8" fill={skin} />
      <rect x="66" y="84" width="8" height="8" fill={skin} />
      <rect x="32" y="90" width="14" height="26" fill="#334D5E" />
      <rect x="50" y="90" width="14" height="26" fill="#334D5E" />
      <rect x="29" y="116" width="18" height="8" fill="#22323B" />
      <rect x="49" y="116" width="18" height="8" fill="#22323B" />
    </>;
  })();
  return <>
    <rect x="36" y="24" width="24" height="24" fill={skin} />
    {hairShape}
    <rect x="36" y="33" width="4" height="4" fill={ink} />
    <rect x="56" y="33" width="4" height="4" fill={ink} />
    <rect x="44" y="42" width="8" height="2" fill="#9B5E4E" />
    {accessory}
    {body}
    {character.outfit === 'labcoat' && <rect x="46" y="54" width="4" height="36" fill="#A9C3C2" />}
    {character.outfit === 'starcloak' && <>
      <rect x="46" y="62" width="4" height="4" fill="#F4D36B" />
      <rect x="38" y="76" width="4" height="4" fill="#F4D36B" />
      <rect x="56" y="76" width="4" height="4" fill="#F4D36B" />
    </>}
    {character.outfit === 'plaid' && <>
      <rect x="36" y="60" width="2" height="26" fill="#E9DCC2" opacity=".7" />
      <rect x="44" y="56" width="2" height="32" fill="#E9DCC2" opacity=".7" />
      <rect x="52" y="60" width="2" height="26" fill="#E9DCC2" opacity=".7" />
      <rect x="30" y="68" width="34" height="2" fill="#E9DCC2" opacity=".7" />
      <rect x="30" y="80" width="34" height="2" fill="#E9DCC2" opacity=".7" />
    </>}
    {character.outfit === 'overalls' && <>
      <rect x="38" y="54" width="6" height="14" fill="#E9DCC2" />
      <rect x="52" y="54" width="6" height="14" fill="#E9DCC2" />
      <rect x="40" y="68" width="16" height="10" fill="#38607C" />
      <rect x="46" y="70" width="4" height="4" fill="#E0A92B" />
    </>}
    {character.outfit === 'kimono' && <>
      <rect x="44" y="54" width="8" height="34" fill="#F4E7D0" />
      <rect x="28" y="76" width="40" height="8" fill="#B85245" />
      <rect x="46" y="76" width="4" height="8" fill="#E0A92B" />
    </>}
    {character.outfit === 'raincoat' && <>
      <rect x="46" y="56" width="4" height="32" fill="#E9F1F0" opacity=".8" />
      <rect x="44" y="62" width="3" height="3" fill="#6E6A63" />
      <rect x="44" y="72" width="3" height="3" fill="#6E6A63" />
    </>}
    {character.outfit === 'royalRobe' && <>
      <rect x="46" y="56" width="4" height="32" fill="#E0A92B" />
      <rect x="30" y="80" width="36" height="4" fill="#E0A92B" />
      <rect x="38" y="56" width="4" height="12" fill="#E9DCC2" />
      <rect x="54" y="56" width="4" height="12" fill="#E9DCC2" />
    </>}
    {character.outfit === 'auroraDress' && <>
      <rect x="38" y="70" width="20" height="3" fill="#B8F0E8" />
      <rect x="30" y="88" width="36" height="3" fill="#B8F0E8" />
      <rect x="44" y="58" width="8" height="8" fill="#FFF3B8" opacity=".8" />
    </>}
    {vest && <>
      <rect x="40" y="54" width="16" height="30" fill="#EDF2F6" />
      <rect x="46" y="54" width="4" height="28" fill="#B85245" />
      <rect x="46" y="82" width="4" height="4" fill="#B85245" />
    </>}
    {(() => {
      const left = dress || isFemale ? 33 : 29;
      const right = dress || isFemale ? 47 : 49;
      if (character.shoes === 'boots') return <>
        <rect x={left} y="109" width="16" height="15" fill={shoe} />
        <rect x={right} y="109" width="16" height="15" fill={shoe} />
        <rect x={left} y="120" width="16" height="4" fill={ink} />
        <rect x={right} y="120" width="16" height="4" fill={ink} />
      </>;
      if (character.shoes === 'sandals') return <>
        <rect x={left} y="116" width="16" height="8" fill={shoe} />
        <rect x={right} y="116" width="16" height="8" fill={shoe} />
        <rect x={left + 2} y="114" width="12" height="3" fill="#8A5B3C" />
        <rect x={right + 2} y="114" width="12" height="3" fill="#8A5B3C" />
      </>;
      if (character.shoes === 'heels') return <>
        <rect x={left} y="116" width="16" height="6" fill={shoe} />
        <rect x={right} y="116" width="16" height="6" fill={shoe} />
        <rect x={left + 11} y="122" width="5" height="3" fill={shoe} />
        <rect x={right + 11} y="122" width="5" height="3" fill={shoe} />
      </>;
      if (character.shoes === 'hightops') return <>
        <rect x={left} y="112" width="16" height="12" fill={shoe} />
        <rect x={right} y="112" width="16" height="12" fill={shoe} />
        <rect x={left} y="118" width="16" height="3" fill="#F4F1E8" />
        <rect x={right} y="118" width="16" height="3" fill="#F4F1E8" />
      </>;
      if (character.shoes === 'slippers') return <>
        <rect x={left} y="116" width="16" height="8" fill={shoe} />
        <rect x={right} y="116" width="16" height="8" fill={shoe} />
        <rect x={left + 3} y="118" width="10" height="3" fill="#F4EEFF" />
        <rect x={right + 3} y="118" width="10" height="3" fill="#F4EEFF" />
      </>;
      return <>
        <rect x={left} y="116" width="16" height="8" fill={shoe} />
        <rect x={right} y="116" width="16" height="8" fill={shoe} />
        <rect x={left} y="120" width="16" height="4" fill="#C9D5D2" />
        <rect x={right} y="120" width="16" height="4" fill="#C9D5D2" />
      </>;
    })()}
    {(() => {
      switch (character.bag) {
        case 'backpack': return <>
          <rect x="17" y="62" width="12" height="20" rx="3" fill="#7C533A" stroke={ink} strokeWidth="1.2" />
          <rect x="21" y="68" width="5" height="7" fill="#A97A54" />
          <rect x="30" y="56" width="4" height="26" fill="#6D4731" opacity=".55" />
        </>;
        case 'tote': return <>
          <rect x="62" y="84" width="17" height="18" rx="2" fill="#D9C39B" stroke={ink} strokeWidth="1.2" />
          <rect x="67" y="78" width="3" height="8" fill="#B49B72" />
          <rect x="72" y="78" width="3" height="8" fill="#B49B72" />
        </>;
        case 'satchel': return <>
          <rect x="61" y="82" width="18" height="15" rx="2" fill="#8A5B3C" stroke={ink} strokeWidth="1.2" />
          <rect x="61" y="86" width="18" height="3" fill="#6D4731" />
          <rect x="68" y="89" width="4" height="4" fill="#E0A92B" />
          <rect x="46" y="56" width="4" height="20" fill="#6D4731" opacity=".5" />
        </>;
        case 'miniBag': return <>
          <rect x="64" y="86" width="13" height="12" rx="3" fill="#E9A8C4" stroke={ink} strokeWidth="1.2" />
          <rect x="68" y="80" width="5" height="7" fill="#C77E9C" />
          <rect x="69" y="90" width="3" height="3" fill="#F4D36B" />
        </>;
        default: return null;
      }
    })()}
    {handheld}
    <rect x="20" y="124" width="56" height="3" fill="#000" opacity=".12" />
  </>;
}

export function PixelCharacterArt({ character, size = 132, className = '' }: {
  character: PixelCharacter; size?: number; className?: string;
}) {
  return (
    <svg viewBox="0 0 96 128" width={size} height={size} shapeRendering="crispEdges" className={className}
      role="img" aria-label={`Customisable pixel-art study character${character.type ? ` (${character.type})` : ''}`}>
      <PixelBody character={character} />
    </svg>
  );
}

/** A small full-body pixel companion with saved clothes and accessories. */
function PetSprite({ pet }: { pet: PixelPet }) {
  const color = petColors[pet.animal] ?? petColors.other;
  const outline = { stroke: ink, strokeWidth: 1.4, strokeLinejoin: 'round' as const };
  const ears = (() => {
    switch (pet.animal) {
      case 'fox': return <>
        <path d="M9 11 L7 2 L17 9 Z" fill={color} {...outline} />
        <path d="M31 11 L33 2 L23 9 Z" fill={color} {...outline} />
        <path d="M11 9 L10 5 L14 8 Z" fill="#F5C7A8" />
        <path d="M29 9 L30 5 L26 8 Z" fill="#F5C7A8" />
      </>;
      case 'dog': return <>
        <rect x="5" y="11" width="8" height="13" rx="2" fill="#B98052" {...outline} />
        <rect x="27" y="11" width="8" height="13" rx="2" fill="#B98052" {...outline} />
      </>;
      case 'rabbit': return <>
        <rect x="11" y="0" width="6" height="14" rx="2" fill={color} {...outline} />
        <rect x="23" y="0" width="6" height="14" rx="2" fill={color} {...outline} />
        <rect x="13" y="3" width="2" height="8" fill="#E9A9A2" />
        <rect x="25" y="3" width="2" height="8" fill="#E9A9A2" />
      </>;
      case 'mouse': return <>
        <circle cx="10" cy="9" r="6" fill={color} {...outline} />
        <circle cx="30" cy="9" r="6" fill={color} {...outline} />
        <circle cx="10" cy="9" r="3" fill="#E9A9A2" />
        <circle cx="30" cy="9" r="3" fill="#E9A9A2" />
      </>;
      case 'snake': return <rect x="9" y="7" width="22" height="15" fill={color} {...outline} />;
      default: return <>
        <path d="M10 10 L12 4 L18 9 Z" fill={color} {...outline} />
        <path d="M30 10 L28 4 L22 9 Z" fill={color} {...outline} />
      </>;
    }
  })();
  const tail = (() => {
    switch (pet.animal) {
      case 'fox': return <path d="M32 28 Q41 23 36 14 Q29 18 30 26 Z" fill="#D97A2B" {...outline} />;
      case 'dog': return <path d="M31 27 q9 -2 7 -9" stroke="#B98052" strokeWidth="5" fill="none" strokeLinecap="round" />;
      case 'cat': return <path d="M31 27 q8 -1 6 -8" stroke={color} strokeWidth="4" fill="none" strokeLinecap="round" />;
      case 'rabbit': return <circle cx="34" cy="27" r="4" fill="#F4EEFF" {...outline} />;
      case 'mouse': return <path d="M31 28 q9 4 6 -3" stroke={color} strokeWidth="2.5" fill="none" strokeLinecap="round" />;
      case 'snake': return <path d="M30 29 q10 1 6 -9" stroke={color} strokeWidth="7" fill="none" strokeLinecap="round" />;
      default: return <circle cx="33" cy="27" r="5" fill="#F4EEFF" {...outline} />;
    }
  })();
  const cape = (() => {
    switch (pet.outfit) {
      case 'starCape': return <path d="M9 17 L31 17 L36 33 L4 33 Z" fill="#5C4C8C" {...outline} />;
      case 'royalCape': return <path d="M9 17 L31 17 L37 34 L3 34 Z" fill="#6A3C7C" {...outline} />;
      case 'raincoat': return <path d="M8 18 L32 18 L34 34 L6 34 Z" fill="#D7B23A" {...outline} />;
      default: return null;
    }
  })();
  const outfit = (() => {
    switch (pet.outfit) {
      case 'bandana': return <>
        <rect x="10" y="20" width="21" height="3" fill="#C45D52" />
        <path d="M19 23 L23 29 L27 23 Z" fill="#C45D52" />
      </>;
      case 'scarf': return <>
        <rect x="10" y="20" width="21" height="4" fill="#1C7868" />
        <rect x="27" y="24" width="5" height="8" fill="#1C7868" />
      </>;
      case 'starCape': return <rect x="19" y="23" width="3" height="3" fill="#F4D36B" />;
      case 'royalCape': return <>
        <rect x="19" y="22" width="3" height="8" fill="#E0A92B" />
        <rect x="12" y="29" width="17" height="3" fill="#E0A92B" />
      </>;
      case 'raincoat': return <>
        <rect x="11" y="21" width="19" height="11" fill="#D7B23A" />
        <rect x="20" y="22" width="2" height="9" fill="#B88732" />
        <rect x="14" y="24" width="3" height="3" fill="#6E6A63" />
        <rect x="24" y="24" width="3" height="3" fill="#6E6A63" />
      </>;
      case 'sweater': return <>
        <rect x="11" y="20" width="19" height="11" fill="#C46A8A" />
        <rect x="15" y="23" width="11" height="2" fill="#E9A8C4" />
        <rect x="13" y="27" width="15" height="2" fill="#E9A8C4" />
      </>;
      case 'overalls': return <>
        <rect x="11" y="21" width="19" height="10" fill="#4E7A9A" />
        <rect x="14" y="18" width="4" height="8" fill="#E9DCC2" />
        <rect x="23" y="18" width="4" height="8" fill="#E9DCC2" />
        <rect x="18" y="24" width="5" height="5" fill="#38607C" />
        <rect x="20" y="25" width="2" height="2" fill="#E0A92B" />
      </>;
      default: return null;
    }
  })();
  const accessory = (() => {
    switch (pet.accessory) {
      case 'bow': return <>
        <path d="M15 5 L20 8 L15 11 Z" fill="#E487A0" />
        <path d="M26 5 L21 8 L26 11 Z" fill="#E487A0" />
        <rect x="19" y="7" width="3" height="3" fill="#B85245" />
      </>;
      case 'bell': return <circle cx="20" cy="23" r="3" fill="#E0A92B" stroke={ink} strokeWidth="1.2" />;
      case 'tinyCrown': return <>
        <rect x="14" y="3" width="13" height="4" fill="#E0A92B" />
        <rect x="14" y="1" width="3" height="3" fill="#E0A92B" />
        <rect x="19" y="0" width="3" height="4" fill="#E0A92B" />
        <rect x="24" y="1" width="3" height="3" fill="#E0A92B" />
      </>;
      case 'flower': return <>
        <rect x="27" y="4" width="4" height="4" fill="#E9A8C4" />
        <rect x="30" y="2" width="4" height="4" fill="#F4D36B" />
        <rect x="30" y="6" width="4" height="4" fill="#E9A8C4" />
        <rect x="31" y="4" width="3" height="3" fill="#FFF3B8" />
      </>;
      case 'collar': return <>
        <rect x="11" y="20" width="19" height="3" fill="#B85245" />
        <rect x="19" y="23" width="4" height="4" rx="1" fill="#E0A92B" stroke={ink} strokeWidth="1" />
      </>;
      case 'winterHat': return <>
        <rect x="9" y="4" width="22" height="7" rx="3" fill="#4E7A9A" />
        <rect x="8" y="10" width="24" height="3" fill="#E9F1F0" />
        <rect x="18" y="0" width="5" height="5" rx="2" fill="#E9F1F0" />
      </>;
      case 'glasses': return <>
        <rect x="11" y="12" width="9" height="6" rx="2" fill="none" stroke={ink} strokeWidth="1.5" />
        <rect x="24" y="12" width="9" height="6" rx="2" fill="none" stroke={ink} strokeWidth="1.5" />
        <rect x="20" y="14" width="4" height="1.5" fill={ink} />
      </>;
      case 'pearlCollar': return <>
        <rect x="11" y="20" width="19" height="3" fill="#F4EEFF" />
        <circle cx="14" cy="21.5" r="1.5" fill="#E9F1F0" stroke={ink} strokeWidth=".6" />
        <circle cx="20" cy="21.5" r="1.5" fill="#E9F1F0" stroke={ink} strokeWidth=".6" />
        <circle cx="26" cy="21.5" r="1.5" fill="#E9F1F0" stroke={ink} strokeWidth=".6" />
      </>;
      case 'royalCrown': return <>
        <rect x="12" y="2" width="17" height="5" fill="#E0A92B" />
        <rect x="12" y="0" width="4" height="4" fill="#E0A92B" />
        <rect x="19" y="-1" width="4" height="5" fill="#E0A92B" />
        <rect x="26" y="0" width="4" height="4" fill="#E0A92B" />
        <rect x="13" y="4" width="3" height="2" fill="#C45D52" />
        <rect x="19" y="4" width="3" height="2" fill="#4E7A9A" />
        <rect x="25" y="4" width="3" height="2" fill="#C45D52" />
      </>;
      case 'backpack': return <>
        <rect x="3" y="19" width="9" height="11" rx="2" fill="#7C533A" stroke={ink} strokeWidth="1.2" />
        <rect x="6" y="22" width="4" height="4" fill="#A97A54" />
        <rect x="10" y="17" width="3" height="14" fill="#6D4731" opacity=".6" />
      </>;
      default: return null;
    }
  })();

  return <>
    <rect x="4" y="34" width="32" height="2" fill="#000" opacity=".12" />
    {cape}
    {tail}
    {pet.animal === 'snake' ? (
      <path d="M12 30 Q8 22 16 20 L28 20 Q35 22 30 30 Z" fill={color} {...outline} />
    ) : <>
      <rect x="11" y="19" width="19" height="13" fill={color} {...outline} />
      <rect x="15" y="31" width="5" height="4" fill={color} {...outline} />
      <rect x="23" y="31" width="5" height="4" fill={color} {...outline} />
    </>}
    {pet.animal !== 'snake' && <rect x="8" y="9" width="24" height="14" fill={color} {...outline} />}
    {ears}
    <rect x="14" y="14" width="3" height="4" fill={ink} />
    <rect x="24" y="14" width="3" height="4" fill={ink} />
    <rect x="19" y="19" width="3" height="2" fill="#B46A5F" />
    {outfit}
    {accessory}
  </>;
}

/** Reusable pet portrait so wardrobes and reward reveals show the saved look. */
export function PixelPetArt({ pet, size = 96, className = '' }: {
  pet: PixelPet; size?: number; className?: string;
}) {
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} shapeRendering="crispEdges" className={className}
      role="img" aria-label={`Customisable pixel-art ${pet.animal} companion`}>
      <PetSprite pet={pet} />
    </svg>
  );
}

/** A tiny locally-drawn vignette for the ten-active-minute playful chase. */
export function ChasePairArt({ variant, size = 40 }: { variant: string; size?: number }) {
  const pair = chasePairFor(variant);
  const sprite = (animal: AnimalId, className: string) => (
    <svg
      viewBox="0 0 40 40" width={size} height={size} shapeRendering="crispEdges"
      className={className} aria-hidden="true" focusable="false"
    >
      <PetSprite pet={{ animal, outfit: 'none', accessory: 'none' }} />
    </svg>
  );
  return (
    <span dir="ltr" className="fb-chase-pair inline-flex items-end" aria-label={pair.label}>
      {sprite(pair.chaser, `fb-chase-pursuer fb-chase-${variant}`)}
      {sprite(pair.friend, 'fb-chase-partner')}
    </span>
  );
}

export function PixelWorldArt({ world, animal, size = 260, className = '', character, pet, chase }: {
  world: PixelWorld; animal: AnimalId; size?: number; className?: string;
  character?: PixelCharacter; pet?: PixelPet; chase?: { variant: string } | null;
}) {
  const furniture = (() => {
    switch (world.furniture) {
      case 'plant': return <>
        <rect x="170" y="80" width="24" height="24" fill="#B4693B" />
        <rect x="176" y="58" width="12" height="24" fill="#4E8B52" />
        <rect x="168" y="64" width="28" height="12" fill="#69A85F" />
      </>;
      case 'bookshelf': return <>
        <rect x="166" y="52" width="40" height="52" fill="#7C533A" />
        <rect x="170" y="58" width="8" height="14" fill="#C45D52" />
        <rect x="180" y="58" width="8" height="14" fill="#4F82A0" />
        <rect x="190" y="58" width="8" height="14" fill="#D2A83C" />
        <rect x="170" y="78" width="28" height="8" fill="#E9DCC2" />
      </>;
      case 'lamp': return <>
        <rect x="190" y="54" width="8" height="48" fill="#6E6A63" />
        <rect x="176" y="40" width="36" height="16" fill="#E3B54F" />
        <rect x="176" y="56" width="36" height="4" fill="#B88732" />
      </>;
      default: return <>
        <rect x="160" y="84" width="52" height="8" fill="#8A5B3C" />
        <rect x="166" y="92" width="6" height="20" fill="#6D4731" />
        <rect x="200" y="92" width="6" height="20" fill="#6D4731" />
        <rect x="176" y="74" width="20" height="10" fill="#DCE9E6" />
      </>;
    }
  })();
  const decor = (() => {
    switch (world.decor) {
      case 'stars': return <>
        <rect x="26" y="26" width="6" height="6" fill="#F4D36B" />
        <rect x="66" y="16" width="6" height="6" fill="#F4D36B" />
        <rect x="112" y="34" width="6" height="6" fill="#F4D36B" />
      </>;
      case 'moon': return <>
        <rect x="100" y="18" width="22" height="22" fill="#F1D98B" />
        <rect x="108" y="18" width="22" height="22" fill="rgb(var(--fb-bg))" />
      </>;
      case 'garden': return <>
        <rect x="16" y="92" width="68" height="18" fill="#6B9A5C" />
        <rect x="30" y="80" width="8" height="14" fill="#4E8B52" />
        <rect x="26" y="76" width="16" height="8" fill="#D9868E" />
        <rect x="58" y="82" width="8" height="12" fill="#4E8B52" />
        <rect x="54" y="78" width="16" height="8" fill="#EFC35E" />
      </>;
      default: return null;
    }
  })();
  const petLook: PixelPet = pet ?? world.pet ?? { animal, outfit: 'none', accessory: 'none' };
  const chaseClass = chase ? `fb-chase-${chase.variant}` : '';
  return (
    <svg viewBox="0 0 220 140" width={size} height={size * 140 / 220} shapeRendering="crispEdges" className={className}
      role="img" aria-label={`My Little World with ${petLook.animal} companion${character ? ' and your pixel character' : ''}`}>
      <rect x="0" y="112" width="220" height="28" fill="#B8C9B4" />
      <rect x="0" y="108" width="220" height="6" fill="#88A982" />
      {decor}
      {furniture}
      <rect x="90" y="112" width="44" height="4" fill="#000" opacity=".12" />
      {character ? (
        <g transform="translate(78 14)">
          <g transform="scale(.72)">
            <g className={chase ? 'fb-chase-human' : ''}>
              <PixelBody character={character} />
            </g>
          </g>
        </g>
      ) : (
        <rect x="92" y="74" width="40" height="38" fill="#DCE9E6" opacity=".35" />
      )}
      <g transform="translate(140 76)">
        <g className={chaseClass}>
          <PetSprite pet={petLook} />
        </g>
      </g>
    </svg>
  );
}
