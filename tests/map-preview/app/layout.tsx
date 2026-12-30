import RootLayout from '../../../app/layout';
export default function Layout({children}:{children:React.ReactNode}){
  return <RootLayout><p className="bg-amber-300 p-3 text-center text-slate-950">LOCAL PREVIEW — sample campus listings. Sponsor deals may show copied official photos; check their current terms.</p>{children}</RootLayout>;
}
