// SPDX-License-Identifier: AGPL-3.0-or-later
// Langues automatiques (lot 17) : choix de la piste correspondante (langue,
// nature, codec, canaux, forcés, malentendants), portée et modifications.

import { describe, expect, it } from 'vitest';
import type {
  PlexEpisode,
  PlexPart,
  PlexStream,
} from '../../../src/integrations/activity/plex-streams';
import {
  choiceSignature,
  episodeLabel,
  inScope,
  matchAudio,
  matchSubtitle,
  planChanges,
  trackChoice,
  type TrackChoice,
} from '../../../src/modules/plex-languages/match';

let nextId = 1;
function stream(fields: Partial<PlexStream>): PlexStream {
  nextId += 1;
  return {
    id: nextId,
    languageCode: 'fra',
    codec: 'aac',
    audioChannelLayout: 'stereo',
    channels: 2,
    title: null,
    displayTitle: null,
    extendedDisplayTitle: null,
    forced: false,
    hearingImpaired: false,
    visualImpaired: false,
    selected: false,
    ...fields,
  };
}

function episode(
  season: number,
  index: number,
  audio: PlexStream[],
  subtitles: PlexStream[] = [],
): PlexEpisode {
  const part: PlexPart = { id: season * 100 + index, audio, subtitles };
  return {
    ratingKey: String(season * 100 + index),
    showKey: '900',
    show: 'Les Veilleurs',
    season,
    index,
    parts: [part],
  };
}

function choice(audio: PlexStream, subtitle: PlexStream | null = null): TrackChoice {
  return { audio, audioRank: 0, subtitle, subtitleRank: subtitle === null ? -1 : 0 };
}

describe('trackChoice', () => {
  it('piste audio et sous-titres choisis du premier fichier', () => {
    const en = stream({ languageCode: 'eng', selected: true });
    const sub = stream({ languageCode: 'fra', selected: true });
    const found = trackChoice(episode(1, 1, [stream({}), en], [stream({}), sub]));
    expect(found?.audio).toBe(en);
    expect(found?.audioRank).toBe(1);
    expect(found?.subtitle).toBe(sub);
    expect(found && choiceSignature(found)).toBe(`${String(en.id)}:${String(sub.id)}`);
  });

  it('sans piste marquée : la première ; sans piste audio : rien', () => {
    const first = stream({});
    expect(trackChoice(episode(1, 1, [first, stream({ languageCode: 'eng' })]))?.audio).toBe(first);
    expect(trackChoice(episode(1, 1, []))).toBeNull();
  });
});

describe('matchAudio', () => {
  it('même langue, puis le même codec et la même disposition', () => {
    const reference = stream({ languageCode: 'eng', codec: 'eac3', audioChannelLayout: '5.1' });
    const candidates = [
      stream({ languageCode: 'fra', codec: 'eac3', audioChannelLayout: '5.1' }),
      stream({ languageCode: 'eng', codec: 'aac', audioChannelLayout: 'stereo', title: 'a' }),
      stream({ languageCode: 'eng', codec: 'eac3', audioChannelLayout: '5.1', title: 'b' }),
    ];
    expect(matchAudio(choice(reference), candidates)).toBe(candidates[2]);
    expect(matchAudio(choice(reference), candidates.slice(0, 1))).toBeNull();
  });

  it('commentaire et audiodescription écartés sauf s’ils sont choisis', () => {
    const main = stream({ languageCode: 'eng', title: 'English' });
    const commentary = stream({ languageCode: 'eng', title: 'Director commentary' });
    const described = stream({ languageCode: 'eng', visualImpaired: true });
    expect(matchAudio(choice(stream({ languageCode: 'eng' })), [commentary, main])).toBe(main);
    expect(
      matchAudio(choice(stream({ languageCode: 'eng', title: 'Commentary' })), [main, commentary]),
    ).toBe(commentary);
    expect(
      matchAudio(choice(stream({ languageCode: 'eng', visualImpaired: true })), [main, described]),
    ).toBe(described);
  });

  it('titres identiques : une stéréo choisie préfère le multicanal', () => {
    const stereo = stream({ languageCode: 'eng', channels: 2, audioChannelLayout: 'x' });
    const surround = stream({ languageCode: 'eng', channels: 6, audioChannelLayout: 'y' });
    const reference = stream({ languageCode: 'eng', channels: 2, audioChannelLayout: 'z' });
    expect(matchAudio(choice(reference), [stereo, surround])).toBe(surround);
  });

  it('égalité : la piste au rang de la référence', () => {
    const a = stream({ languageCode: 'eng' });
    const b = stream({ languageCode: 'eng' });
    const reference = stream({ languageCode: 'eng' });
    expect(matchAudio({ ...choice(reference), audioRank: 1 }, [a, b])).toBe(b);
  });
});

describe('matchSubtitle', () => {
  const audio = stream({ languageCode: 'eng' });

  it('langue des sous-titres choisis, malentendants si la référence l’est', () => {
    const plain = stream({ languageCode: 'fra' });
    const sdh = stream({ languageCode: 'fra', hearingImpaired: true });
    expect(matchSubtitle(choice(audio, stream({ languageCode: 'fra' })), [sdh, plain])).toBe(plain);
    expect(
      matchSubtitle(choice(audio, stream({ languageCode: 'fra', hearingImpaired: true })), [
        plain,
        sdh,
      ]),
    ).toBe(sdh);
  });

  it('sans sous-titres choisis : forcés de la langue de l’audio seulement', () => {
    const forced = stream({ languageCode: 'eng', forced: true });
    const full = stream({ languageCode: 'eng' });
    expect(matchSubtitle(choice(audio), [full, forced])).toBe(forced);
    expect(matchSubtitle(choice(audio), [full])).toBeNull();
  });

  it('forcés repérés aussi par leur titre', () => {
    const forced = stream({ languageCode: 'fra', title: 'Forced' });
    const reference = stream({ languageCode: 'fra', forced: true });
    expect(matchSubtitle(choice(audio, reference), [stream({ languageCode: 'fra' }), forced])).toBe(
      forced,
    );
  });
});

describe('inScope', () => {
  const reference = { ratingKey: '205', season: 2, index: 5 };
  const at = (season: number, index: number) => ({
    ratingKey: String(season * 100 + index),
    season,
    index,
  });

  it('suivants, saison, série ; jamais la référence', () => {
    expect(inScope(reference, at(2, 6), 'next')).toBe(true);
    expect(inScope(reference, at(3, 1), 'next')).toBe(true);
    expect(inScope(reference, at(2, 4), 'next')).toBe(false);
    expect(inScope(reference, at(2, 1), 'season')).toBe(true);
    expect(inScope(reference, at(3, 1), 'season')).toBe(false);
    expect(inScope(reference, at(1, 1), 'show')).toBe(true);
    expect(inScope(reference, reference, 'show')).toBe(false);
  });

  it('code d’épisode', () => {
    expect(episodeLabel({ season: 1, index: 2 })).toBe('S01E02');
  });
});

describe('planChanges', () => {
  it('ne touche qu’aux pistes à changer', () => {
    const reference = choice(
      stream({ languageCode: 'eng', selected: true }),
      stream({ languageCode: 'fra', selected: true }),
    );
    const done = episode(
      1,
      2,
      [stream({ languageCode: 'fra' }), stream({ languageCode: 'eng', selected: true })],
      [stream({ languageCode: 'fra', selected: true })],
    );
    const enAudio = stream({ languageCode: 'eng' });
    const frSub = stream({ languageCode: 'fra' });
    const todo = episode(1, 3, [stream({ languageCode: 'fra', selected: true }), enAudio], [frSub]);
    const changes = planChanges(reference, [done, todo], { subtitles: true });
    expect(changes).toEqual([
      { episode: todo, partId: 103, audio: enAudio.id, subtitle: frSub.id },
    ]);
    expect(planChanges(reference, [todo], { subtitles: false })[0]?.subtitle).toBeNull();
  });

  it('sous-titres coupés sur la référence : retirés ailleurs', () => {
    const reference = choice(stream({ languageCode: 'eng', selected: true }));
    const target = episode(
      1,
      2,
      [stream({ languageCode: 'eng', selected: true })],
      [stream({ languageCode: 'fra', selected: true })],
    );
    expect(planChanges(reference, [target], { subtitles: true })[0]?.subtitle).toBe(0);
  });

  it('sous-titres introuvables : laissés tels quels', () => {
    const reference = choice(
      stream({ languageCode: 'eng', selected: true }),
      stream({ languageCode: 'deu', selected: true }),
    );
    const target = episode(
      1,
      2,
      [stream({ languageCode: 'eng', selected: true })],
      [stream({ languageCode: 'fra', selected: true })],
    );
    expect(planChanges(reference, [target], { subtitles: true })).toEqual([]);
  });

  it('une seule piste audio : rien à choisir', () => {
    const reference = choice(stream({ languageCode: 'eng', selected: true }));
    const target = episode(1, 2, [stream({ languageCode: 'eng' })]);
    expect(planChanges(reference, [target], { subtitles: false })).toEqual([]);
  });
});
