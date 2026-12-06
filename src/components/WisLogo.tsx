import wisLogoImg from '../assets/wis-logo.png';

interface WisLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<WisLogoProps['size']>, string> = {
  sm: 'h-7 w-auto',
  md: 'h-9 w-auto',
  lg: 'h-11 w-auto',
};

export function WisLogo({ size = 'md', className = '' }: WisLogoProps) {
  return (
    <img
      src={wisLogoImg}
      alt="WIS Indonesia Services"
      className={`shrink-0 object-contain select-none ${SIZE_CLASSES[size]} ${className}`}
    />
  );
}

export default WisLogo;
