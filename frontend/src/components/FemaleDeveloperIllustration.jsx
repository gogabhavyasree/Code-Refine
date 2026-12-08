import developerGirl3d from '../assets/developer-girl-3d.png';

export default function FemaleDeveloperIllustration() {
  return (
    <div className="flex w-full items-center justify-center py-1 select-none">
      <img
        src={developerGirl3d}
        alt="3D cartoon female developer typing code on a laptop"
        className="animate-subtle-typing block h-auto w-full max-w-[460px] rounded-2xl border border-[#C8E4D3] object-contain shadow-[0_8px_18px_rgba(6,75,60,0.08)] sm:max-w-[500px]"
      />
    </div>
  );
}
