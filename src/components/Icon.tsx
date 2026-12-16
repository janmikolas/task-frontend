import add from '../assets/icons/icon-add.svg';
import back from '../assets/icons/icon-backwards.svg';
import forward from '../assets/icons/icon-forward.svg';
import hide from '../assets/icons/icon-hide.svg';
import more from '../assets/icons/icon-more.svg';
import show from '../assets/icons/icon-show.svg';

const icons = {add, back, forward, hide, more, show};

export function Icon({name}: {name: keyof typeof icons}) {
  return <span aria-hidden="true" className="icon" style={{maskImage: `url("${icons[name]}")`}} />;
}
