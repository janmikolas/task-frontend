import add from '../assets/icons/icon-add.svg';
import back from '../assets/icons/icon-backwards.svg';
import forward from '../assets/icons/icon-forward.svg';
import hide from '../assets/icons/icon-hide.svg';
import more from '../assets/icons/icon-more.svg';
import show from '../assets/icons/icon-show.svg';

const icons = {add, back, forward, hide, more, show};

export const iconButtonClasses =
  'grid size-7 place-items-center rounded-md not-disabled:hover:bg-canvas aria-expanded:bg-canvas';

export function Icon({name}: {name: keyof typeof icons}) {
  return (
    <span
      aria-hidden="true"
      className="inline-block size-4 flex-none bg-current mask-contain mask-center mask-no-repeat"
      style={{maskImage: `url("${icons[name]}")`}}
    />
  );
}
