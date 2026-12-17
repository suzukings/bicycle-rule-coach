const vehicleSignal = 'Vehicle signal facing you';
const pedestrianSignal = 'Pedestrian signal facing you';
const straightOnRoad = 'Going straight on the road';
const sidewalkCrossing = 'Crossing from the sidewalk';

const bicycle = {
  red: {
    title: 'Red light', status: 'Red', caption: straightOnRoad, applies: vehicleSignal,
    speech: 'The light is red. Stop before the stop line.',
    why: 'In this scene, you are riding straight on the road. Even if the pedestrian signal is green, stay behind the stop line when the vehicle signal that applies to you is red.',
  },
  yellow: {
    title: 'Yellow light', status: 'Yellow', caption: straightOnRoad, applies: vehicleSignal,
    speech: 'The light is yellow. As a rule, stop before the stop line.',
    why: 'If the light turns yellow when you are too close to stop safely, an exception applies. In this example, there is enough distance to stop before the line.',
  },
  green: {
    title: 'Green light', status: 'Green', caption: straightOnRoad, applies: vehicleSignal,
    speech: 'The light has turned green. Check left, right, ahead, and behind, including for people crossing, before moving.',
    why: 'A green light allows you to proceed. Check that the way is clear after the light changes.',
  },
  pedestrian: {
    title: 'Person crossing', status: 'Pedestrian', caption: 'Crosswalk without signals',
    applies: 'Give way to pedestrians at crosswalks',
    speech: 'Someone is using the crosswalk. Stop before it and let them cross.',
    why: 'If someone is crossing or about to cross, stop before the crosswalk and give way.',
    question: 'What should the cyclist do here?',
    options: ['Keep going and expect the pedestrian to stop', 'Stop before the crosswalk and check for people crossing'],
    occluded: {
      speech: 'Your view is blocked. Slow down before the crosswalk and check for people crossing.',
      why: 'The camera cannot see past the vehicle. Unless it is clear that nobody is crossing or about to cross, approach at a speed that lets you stop before the crosswalk.',
      options: ['Keep going because no one is visible', 'Slow down enough to stop before the crosswalk and check the blocked side'],
    },
  },
  turn: {
    title: 'Vehicle turning left', status: 'Left turn', caption: 'Beside a large vehicle at an intersection',
    applies: 'Check for traffic at the intersection',
    speech: 'A large vehicle is turning left. Stay back and wait for it to finish turning.',
    why: 'The driver may have a blind spot on the left. Check the turn signal, the vehicle’s movement, and where its rear wheels will pass.',
    question: 'What should the cyclist do here?',
    options: ['Wait before the intersection, then check again after the vehicle completes its turn', 'Ride through the gap between the vehicle and the curb'],
    occluded: {
      speech: 'The vehicle ahead blocks your view of the intersection. Stay behind it and check your surroundings where you can see clearly.',
      why: 'The camera cannot show what the vehicle farther ahead is doing. Leave a safe gap and wait until you can see the route ahead.',
      options: ['Slow down and wait until you can see the way ahead', 'Pass on the left because the vehicle farther ahead is hidden'],
    },
  },
  shared: {
    title: 'Pedestrian and bicycle sign', status: 'Red',
    caption: 'Signed for pedestrians and bicycles', applies: 'Pedestrian signal with the sign',
    speech: 'The signal signed for pedestrians and bicycles is red. Stay behind the designated stopping point.',
    why: 'Where the facing pedestrian signal is signed for pedestrians and bicycles, follow it even when the vehicle signal is green.',
  },
};

const scooterRoad = {
  red: {
    title: 'Vehicle signal is red', status: 'Red', caption: straightOnRoad, applies: vehicleSignal,
    speech: 'In this scene, follow the red vehicle signal and stop before the stop line.',
    why: 'Here you are on the road, and the facing pedestrian signal has no sign for pedestrians and bicycles. Follow the red vehicle signal even when the pedestrian signal is green.',
  },
  green: {
    title: 'Vehicle signal is green', status: 'Green', caption: straightOnRoad, applies: vehicleSignal,
    speech: 'The vehicle signal is green. Check your surroundings and stay clear of the side of any vehicle turning left.',
    why: 'Specified small motorized bicycles generally travel on the left side of the road. When the light turns green, check for turning vehicles and people around the intersection.',
  },
  shared: {
    title: 'Pedestrian and bicycle sign', status: 'Red',
    caption: 'Pedestrian signal signed for pedestrians and bicycles', applies: 'Pedestrian signal with the sign',
    speech: 'The signal signed for pedestrians and bicycles is red. Stop before the designated stopping point.',
    why: 'When riding on the road, a rider of a specified small motorized bicycle follows the facing pedestrian signal if it is signed for pedestrians and bicycles.',
  },
};

const scooterSidewalk = {
  pedestrian: {
    title: 'Sidewalk where riding is permitted', status: 'Pedestrians first',
    caption: 'Sidewalk where the special exception applies', applies: 'Sidewalk eligibility and pedestrian priority',
    speech: 'On a sidewalk where riding is permitted, stop if you would get in someone’s way.',
    why: 'You may ride here only if the vehicle meets the special requirements and signs permit it. Generally keep to the road side of the sidewalk, or use the designated bicycle section when there is one.',
    question: 'What should you do if you might obstruct a pedestrian on a sidewalk where riding is permitted?',
    options: ['Ride through a narrow gap beside them', 'Stop and give the pedestrian space to pass'],
    occluded: {
      speech: 'Your view of the sidewalk ahead is limited. Slow down before proceeding and check for pedestrians.',
      why: 'People can be out of frame or hidden behind a vehicle. Stop before the narrow area if you cannot leave enough space.',
      options: ['Keep moving if the camera shows no one', 'Check the blocked side and stop if necessary'],
    },
  },
  'sidewalk-red': {
    title: 'Red signal at a crosswalk', status: 'Red',
    caption: 'Crossing under the special exception', applies: pedestrianSignal,
    speech: 'The pedestrian signal at this crosswalk is red. Wait before starting to cross.',
    why: 'When crossing at a crosswalk under the special exception for a qualifying scooter, follow the facing pedestrian signal.',
  },
};

const wheelchair = {
  'wheelchair-green': {
    title: 'Pedestrian signal is green', status: 'Green', caption: sidewalkCrossing, applies: pedestrianSignal,
    speech: 'The pedestrian signal is green. Check for turning vehicles and people crossing.',
    why: 'A person using a powered wheelchair that meets the applicable standards is treated as a pedestrian. At this crosswalk, follow the pedestrian signal facing you.',
  },
  'wheelchair-red': {
    title: 'Pedestrian signal is red', status: 'Red', caption: sidewalkCrossing, applies: pedestrianSignal,
    speech: 'The vehicle signal is green, but the pedestrian signal is red. Wait on the sidewalk.',
    why: 'The signal that applies in this scene is the pedestrian signal facing you.',
  },
  'wheelchair-flashing': {
    title: 'Pedestrian signal is flashing green', status: 'Flashing green',
    caption: 'Before starting to cross', applies: pedestrianSignal,
    speech: 'The pedestrian signal is flashing green. If you have not started crossing, wait for the next steady green.',
    why: 'Wait before starting to cross when the green signal flashes. If you are already crossing, promptly finish crossing or turn back.',
  },
};

const profiles = {
  bicycle: {
    label: 'Bicycle', title: 'Bicycle rules',
    summary: 'Generally ride on the left side of the road. The signal that applies and the rules for giving way depend on where you are riding.',
  },
  scooter: {
    label: 'Electric kick scooter', title: 'Electric kick scooter (specified small motorized bicycle)',
    summary: 'This lesson covers vehicles classified as specified small motorized bicycles. Verify the classification with the manufacturer or model information. A plate alone cannot confirm it.',
  },
  wheelchair: {
    label: 'Powered wheelchair', title: 'Powered wheelchair (pedestrian rules)',
    summary: 'Users of powered wheelchairs that meet the applicable standards are treated as pedestrians. On sidewalks and at crosswalks, check for steps or curbs, enough space to pass, and the pedestrian signal.',
  },
};

const scooterContexts = {
  road: {
    label: 'On the road',
    summary: 'Riders of specified small motorized bicycles generally travel on the left side of the road. The minimum age is 16.',
  },
  eligibleSidewalk: {
    label: 'On a sidewalk where riding is permitted',
    summary: 'This example applies where the scooter meets the special requirements and signs permit sidewalk riding. Among other conditions, check that the vehicle is set so it cannot exceed 6 km/h and that its green maximum-speed indicator is flashing.',
  },
};

export function englishScene(scene, profileKey, context = 'road') {
  const lessons = profileKey === 'scooter'
    ? (context === 'eligibleSidewalk' ? scooterSidewalk : scooterRoad)
    : (profileKey === 'wheelchair' ? wheelchair : bicycle);
  const translation = lessons[scene.kind];
  if (!translation) return scene;
  const result = { ...scene, ...translation };
  if (scene.occluded && translation.occluded) {
    result.occluded = { ...scene.occluded, ...translation.occluded };
  }
  return result;
}

export function englishProfile(profile, profileKey) {
  const translation = profiles[profileKey];
  if (!translation) return profile;
  const result = { ...profile, ...translation };
  if (profileKey === 'scooter' && profile.contexts) {
    result.contexts = Object.fromEntries(Object.entries(profile.contexts).map(
      ([key, context]) => [key, { ...context, ...scooterContexts[key] }],
    ));
  }
  if (profileKey === 'scooter' && profile.context) {
    const context = scooterContexts[profile.mode || 'road'];
    result.context = { ...profile.context, ...context };
  }
  return result;
}
