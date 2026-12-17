const caseTranslations = {
  'vehicle-approaching': {
    title: 'Meeting an oncoming vehicle on a narrow road',
    guide: 'Slow down and keep left in your direction of travel. If there is not enough room to pass, wait in a safe place before the narrow section.',
    confirmation: 'Check the vehicle’s direction, where your paths may meet, and the width of the road.',
    wheelchair: [
      'Use the sidewalk or another pedestrian route. If a vehicle may cross your path in a narrow section, wait in a safe place before entering.',
      'Check the pedestrian route, the vehicle’s path, and where you can safely wait.',
    ],
  },
  'vehicle-turning': {
    title: 'A left-turning vehicle may cross your path',
    guide: 'Wait behind the turning vehicle and avoid riding alongside it. Once it has passed, check the signal that applies to you and look for people crossing.',
    confirmation: 'Check the vehicle’s direction, turn indicator, rear wheel path, and people in the crossing.',
    wheelchair: [
      'Before crossing, check the pedestrian signal and look for vehicles turning in either direction. Wait if a turning vehicle may cross your path.',
      'Check the pedestrian signal, turning vehicles, and the curb at the far side.',
    ],
  },
  'vehicle-parked-door': {
    title: 'Passing a stopped or parked vehicle',
    guide: 'Slow down. A door could open or someone could step out from behind the vehicle. Wait if you cannot leave enough room for traffic ahead or behind.',
    confirmation: 'Check whether the vehicle is stopped, the area around its doors, what it might hide, and traffic behind you.',
    wheelchair: [
      'Watch for opening doors and people hidden by the vehicle. If you cannot confirm there is enough room, wait or take a clear route.',
      'Check the stopped vehicle, the area around its doors, slopes, steps, and the width of the route.',
    ],
  },
  'vehicle-rear-pass': {
    title: 'A vehicle passes beside you from behind',
    guide: 'Check behind you and avoid sudden changes in direction. When a motor vehicle passes beside you with limited clearance outside a formal overtaking maneuver, it must use a safe speed for that clearance, and bicycles and qualifying electric scooters must keep as close to the left edge as possible.',
    confirmation: 'The forward-facing camera cannot show traffic behind you. The rules for this type of passing are in Article 18(3) and (4) of Japan’s Road Traffic Act.',
    wheelchair: [
      'If vehicles may approach from behind, check where you can use a pedestrian route or safely wait. Avoid sudden changes in direction.',
      'The forward-facing camera cannot show traffic behind you. Check your surroundings directly.',
    ],
  },
  'person-crossing': {
    title: 'Someone is crossing at a marked crosswalk',
    guide: 'Approach at a speed that lets you stop before the crossing unless it is clear nobody will cross. If someone is crossing or about to cross, stop before the stop line or, if there is no line, just before the crossing.',
    confirmation: 'Check the crosswalk, stop line, people’s movements, and any areas hidden by vehicles.',
    wheelchair: [
      'Before crossing, check the pedestrian signal where present and identify a route that leaves room for the people ahead. Keep a gap in a crowd.',
      'Check curb height, width on the far side, people’s movements, and turning vehicles.',
    ],
  },
  'person-crossing-unsignalized': {
    title: 'Approaching a crosswalk without traffic lights',
    guide: 'Approach at a speed that lets you stop before the crossing unless it is clear nobody will cross. If someone is crossing or about to cross, stop before the stop line or, if there is no line, just before the crossing, and yield.',
    confirmation: 'Check the markings, signs, stop line, people’s movements, and blind spots. See Article 38(1) of Japan’s Road Traffic Act.',
    wheelchair: [
      'Before crossing, look both ways and check for turning vehicles. If a vehicle is approaching, wait until you can confirm it has stopped.',
      'Check whether there are signals, watch cars and bicycles, and check the curb on the far side.',
    ],
  },
  'person-crossing-unmarked': {
    title: 'Someone crosses where there is no marked crosswalk',
    guide: 'At or near an intersection with no marked crosswalk, let anyone already crossing finish without interference. Stop before reaching them if necessary. Elsewhere, slow down and wait if your paths may meet.',
    confirmation: 'Check your position relative to the intersection, whether a crosswalk is present, the person’s movement, and the distance you need to stop. See Article 38-2 for locations at or near intersections.',
    wheelchair: [
      'Use a marked crosswalk if there is one nearby. Otherwise, choose a spot with a clear view, look both ways, and wait if vehicles are close.',
      'Check for a nearby crosswalk, vehicle movement, and the curb and available width on the far side.',
    ],
  },
  'person-ahead': {
    title: 'Someone is ahead on a shared path',
    guide: 'Slow down and give pedestrians priority. On a sidewalk you may use, stop if continuing would obstruct a pedestrian.',
    confirmation: 'Confirm you may use the path and there is enough room to pass without making the person step aside.',
    wheelchair: [
      'Slow down to match the movement of people ahead. Keep a gap and wait until there is enough room to pass.',
      'Check the gap to the person ahead, the ground surface, and the width of the path.',
    ],
  },
  'person-oncoming': {
    title: 'Someone is coming towards you on a shared path',
    guide: 'Slow down. If you cannot leave enough room, stop before you reach the pedestrian and let them go first.',
    confirmation: 'Check whether you may use the path, watch the person’s movement, and look for blind spots around corners or vegetation.',
    wheelchair: [
      'Slow down and give the person room to pass. If moving aside would be difficult, wait in a wider spot.',
      'Check the person’s movement, steps or edges near your wheels, and where you can wait.',
    ],
  },
  'person-group': {
    title: 'Several people leave little room to pass',
    guide: 'On a sidewalk or shared path you may use, stop and wait if there is not enough room. On a busy sidewalk, get off and walk the bicycle if there is enough room to do so.',
    confirmation: 'Check people’s movements and whether you can pass without asking anyone to move. The number of people detected does not show the available width.',
    wheelchair: [
      'Slow down and leave a gap. If you are unsure there is room for your wheelchair, wait before the narrow section or choose a wider route.',
      'Check people’s movements, the width you need, and any steps or slopes. The number of people detected does not show the available width.',
    ],
    scooter: 'On a sidewalk you are permitted to use under the special scooter rules, stop if you would block a pedestrian. Wait until there is enough room.',
  },
  'bicycle-oncoming': {
    title: 'Meeting a bicycle on a sidewalk you may use',
    guide: 'Slow down and watch for pedestrians. Where there is room, pass with the oncoming bicycle on your right. Stop short if there is not enough room.',
    confirmation: 'Check whether the bicycle is coming towards you and whether both can pass without obstructing pedestrians.',
    wheelchair: [
      'Give the oncoming bicycle room to pass. If there is not enough space, wait before the narrow section and avoid sudden changes in direction.',
      'Check whether the bicycle is approaching, how much room you have, any steps, and where you can wait.',
    ],
  },
  'wheelchair-clearance': {
    title: 'Leaving space for a wheelchair user',
    guide: 'Stop or slow down to avoid obstructing someone using a wheelchair.',
    confirmation: 'Check the width of the path, steps or slopes, and the space the person needs to continue.',
    wheelchair: [
      'Check there is enough room to pass and turn. If you cannot see a step or slope clearly, stop before reaching it and look for another route.',
      'Check your wheelchair’s dimensions and the ground in person. A video cannot show whether you have enough room to pass.',
    ],
  },
  'narrow-path': {
    title: 'Entering a riverside path or narrow section',
    guide: 'Check the rules at the entrance and slow down on shared paths. Travel single file in narrow sections and wait before entering if there is not enough room.',
    confirmation: 'Check signs, pedestrians, oncoming traffic, and whether there is a safe place to wait beyond the narrow section.',
    wheelchair: [
      'Check the width and slope at the entrance. If you cannot find room to pass, wait before the narrow section or choose another route.',
      'Check the width, steps, and slope, and identify a place where you can turn around or wait.',
    ],
  },
};

export function englishCase(item, profileKey) {
  const translation = caseTranslations[item.id];
  if (!translation) {
    return {
      ...item,
      title: 'Check the situation in person',
      guide: 'Slow down and leave space. Wait if you cannot check that there is room to pass.',
      confirmation: 'Check the route, applicable signs, and people around you.',
    };
  }
  const [guide, confirmation] = profileKey === 'wheelchair' ? translation.wheelchair :
    [profileKey === 'scooter' && translation.scooter ? translation.scooter : translation.guide, translation.confirmation];
  return { ...item, title: translation.title, guide, confirmation };
}

const signalColors = { red: 'red', yellow: 'yellow', green: 'green' };

export function englishReviewPrompts(profileKey, mode, items = []) {
  const observed = Array.isArray(items) ? items : [];
  const kinds = new Set(observed.map((item) => item?.kind));
  const signals = observed.filter((item) => item?.kind === 'signal');
  const candidates = [];
  if (signals.length > 1) {
    candidates.push('multiple traffic lights');
  } else if (signals.length === 1) {
    const color = signalColors[signals[0].color];
    candidates.push(color ? `a traffic light that appears ${color}` : 'a traffic light with an unclear color');
  }
  if (kinds.has('person')) candidates.push('a person');
  if (kinds.has('vehicle')) candidates.push('a vehicle');
  if (kinds.has('bicycle')) candidates.push('a bicycle');
  const text = candidates.length ? `This frame may show ${candidates.join(', ')}.` :
    'No candidates were detected in this frame. Check for anything out of view or hidden.';
  const hasTraffic = kinds.has('person') || kinds.has('bicycle') || kinds.has('vehicle');

  if (profileKey === 'bicycle') {
    const prompts = [
      signals.length
        ? 'Check which signal applies to you. Stop at the proper stopping point if it is red. If it is green, check your surroundings before continuing.'
        : 'Where there are traffic lights, check which signal applies to your route and direction.',
    ];
    if (!candidates.length) {
      prompts.push('Slow down before a place you cannot see clearly. Stop if necessary and check your surroundings.');
    }
    if (kinds.has('person')) {
      prompts.push('If someone is crossing or about to cross, stop before the stop line or, if there is no line, just before the crossing. When riding on a permitted sidewalk, stop if you would block a pedestrian.');
    }
    if (kinds.has('vehicle')) {
      prompts.push('If a vehicle ahead crosses your path, wait behind it and avoid riding alongside it.');
    }
    if (kinds.has('bicycle')) {
      prompts.push('Keep a gap behind bicycles. Slow down when meeting a bicycle in a narrow place, and stop and yield if there is not enough room.');
    }
    return { text, prompts };
  }
  if (profileKey === 'wheelchair') {
    return {
      text,
      prompts: [
        'At a crosswalk with pedestrian signals, check the pedestrian signal. If it is red or flashing green, wait before crossing. If it is green, look both ways and check for turning vehicles.',
        'On sidewalks, check for steps and slopes and check there is room to pass. The video cannot confirm whether you can get through.',
        ...(hasTraffic ? ['If people or vehicles may cross your path, wait and leave room.'] : []),
      ],
    };
  }
  if (profileKey === 'scooter' && mode === 'eligibleSidewalk') {
    return {
      text,
      prompts: [
        'Use a sidewalk only when your scooter meets the special requirements and the signs allow it. Check that the scooter is limited to 6 km/h and its green maximum-speed indicator is flashing.',
        'Give pedestrians priority and stop if you would obstruct them. When crossing under the special sidewalk rules, check the pedestrian signal facing you.',
      ],
    };
  }
  if (profileKey === 'scooter' && mode === 'road') {
    return {
      text,
      prompts: [
        'Use the left side of the road. If the pedestrian signal facing you is marked for pedestrians and bicycles, follow it. Otherwise, check the vehicle signal that applies to you.',
        hasTraffic ? 'Wait if a vehicle crosses your path or you cannot leave a safe gap.' :
          'Slow down where visibility is poor and check the area you could not see.',
      ],
    };
  }
  return {
    text,
    prompts: ['Confirm your vehicle category and where you were travelling. Check whether you may use the route and which signal applies.'],
  };
}
