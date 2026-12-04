import React from 'react';
import { Link } from 'react-router-dom';
import { useContent } from '../content';

type Row = [string, string, string, string];

const H2 = ({ children }: { children: React.ReactNode }) => <h2 className="text-2xl font-serif text-navy pt-4">{children}</h2>;

function Table({ rows }: { rows: Row[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm border-collapse">
        <thead>
          <tr className="text-left text-navy border-b border-navy/20">
            <th scope="col" className="py-2 pr-4">Име</th>
            <th scope="col" className="py-2 pr-4">Доставчик</th>
            <th scope="col" className="py-2 pr-4">За какво служи</th>
            <th scope="col" className="py-2">Срок</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r[0]} className="border-b border-navy/10 align-top">
              <td className="py-2 pr-4 font-mono text-xs text-navy">{r[0]}</td>
              <td className="py-2 pr-4">{r[1]}</td>
              <td className="py-2 pr-4">{r[2]}</td>
              <td className="py-2">{r[3]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const NECESSARY: Row[] = [
  ['darinero_consent', 'darinero.com', 'Помни избора ви в банера за бисквитки.', '12 месеца'],
  ['darinero_lead', 'darinero.com', 'Помни, че вече сте попълнили формата за каталог, за да не я попълвате отново.', '180 дни'],
  ['darinero_utm, darinero_src', 'darinero.com', 'Помни откъде сте дошли на сайта (кампания, търсачка). Изпраща се към нас само заедно със запитване.', '30 дни'],
  ['darinero_admin', 'darinero.com', 'Сесия за вход в административния панел – само за екипа на DARINERO.', 'до затваряне на браузъра'],
];
export const ANALYTICS: Row[] = [
  ['_ga', 'Google Analytics', 'Различава отделните посетители за анонимна статистика.', '2 години'],
  ['_ga_<ID>', 'Google Analytics', 'Пази състоянието на сесията за статистиката.', '2 години'],
];
export const MARKETING: Row[] = [
  ['_fbp, _fbc', 'Meta (Facebook, Instagram)', 'Измерва дали рекламите ни във Facebook и Instagram водят до запитвания.', '3 месеца'],
  ['_gcl_*', 'Google', 'Измерва дали рекламите ни в Google водят до запитвания.', '3 месеца'],
];

const CookiePolicy = () => {
  const { settings } = useContent();
  const configured = !!(settings.ga4Id || settings.metaPixelId);
  return (
    <main className="pt-32">
      <section className="section-padding bg-white">
        <div className="max-w-3xl mx-auto space-y-6 text-charcoal font-light leading-relaxed">
          <h1 className="text-4xl md:text-5xl text-navy mb-8">Политика за бисквитки</h1>
          {settings.privacyUpdated && <p className="text-sm">Последна промяна: {settings.privacyUpdated}</p>}
          <p>Бисквитките (cookies) и локалното хранилище на браузъра са малки файлове, които сайтът записва на устройството ви. Тук е описано кои използва darinero.com, за какво и как да промените избора си. Администратор е Даринеро ООД{settings.companyId ? `, ЕИК ${settings.companyId}` : ''}, {settings.address || 'ул. Котовск 12, Русе'}.</p>

          <H2>Необходими</H2>
          <p>Нужни са, за да работи сайтът и формите. Не изискват съгласие и не служат за проследяване.</p>
          <Table rows={NECESSARY} />

          <H2>Статистика – само с ваше съгласие</H2>
          <p>Показват ни колко хора посещават сайта и кои страници са полезни. Зареждат се едва след като ги разрешите. IP адресите не се пазят в Google Analytics.</p>
          <Table rows={ANALYTICS} />

          <H2>Реклама – само с ваше съгласие</H2>
          <p>Позволяват ни да измерваме рекламите си. Зареждат се едва след като ги разрешите.</p>
          <Table rows={MARKETING} />

          <H2>Как да промените избора си</H2>
          <p>
            {configured
              ? <>Можете да промените или оттеглите съгласието си по всяко време: <button type="button" className="text-copper underline" onClick={() => window.dispatchEvent(new Event('darinero:cookie-settings'))}>отворете настройките на бисквитките</button> (линкът „Бисквитки“ е и в долната част на всяка страница). При оттегляне спираме измерването веднага и изтриваме бисквитките за статистика и реклама.</>
              : <>В момента сайтът не използва бисквитки за статистика и реклама. Ако започнем, ще ви попитаме за съгласие с банер.</>}
          </p>
          <p>Можете също да изтриете или блокирате бисквитките от настройките на браузъра си. Ако блокирате необходимите, някои форми може да не работят правилно.</p>
          <p>Повече за това как обработваме личните данни: <Link to="/politika-za-poveritelnost" className="text-copper underline">Политика за поверителност</Link>.</p>
        </div>
      </section>
    </main>
  );
};

export default CookiePolicy;
