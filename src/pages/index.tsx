import dynamic from 'next/dynamic';
import Head from 'next/head';

const SimpleScanner = dynamic(() => import('../components/SimpleScanner'), {
  ssr: false,
});

export default function Home() {
  return (
    <>
      <Head>
        <title>Document Scanner</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>
      <SimpleScanner />
    </>
  );
}
