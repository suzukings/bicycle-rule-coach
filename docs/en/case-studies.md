# Crash case studies and demo evaluation

[English guide](app-guide.md) · [日本語](../ja/case-studies.md) · [Project overview](../../README.md)

Public crash reports helped us decide what to ask cyclists to check at intersections. The demo uses fictional scenes without identifying details. It does not reconstruct the crash sites or reassess the causes of individual crashes.

Japan’s National Police Agency (NPA) recorded 3,269 collisions between bicycles and pedestrians in 2025. About half occurred on sidewalks. Our first case focuses on a crosswalk. A separate lesson covers yielding and stopping for pedestrians on sidewalks where cycling is permitted. [NPA, 2026 White Paper on Police](https://www.npa.go.jp/hakusyo/r08/honbun/html/cc5525000.html)

## A cyclist and a pedestrian at an unsignalized crosswalk

On the rainy night of April 17, 2021, in Itabashi, Tokyo, a cyclist struck a pedestrian using a crosswalk at a T-junction with no traffic lights. The Tokyo District Court found that the bicycle lacked a headlight and that the cyclist failed to adjust speed and check both directions in poor visibility. The exercise focuses on slowing down and looking early. [Tokyo District Court judgment of February 18, 2022, pp. 1–2](https://www.courts.go.jp/assets/hanrei/hanrei-pdf-91221.pdf)

**What we want to test.** Do different prompts for a visible pedestrian and an obstructed view help riders distinguish “I can’t see anyone” from “the crossing is clear”? Unless it is clear that nobody is crossing or about to cross, approach at a speed that allows you to stop immediately before the crosswalk. If someone is crossing or about to cross, stop before it and yield. [NPA cycling rules](https://www.npa.go.jp/bureau/traffic/bicycle/portal/rule.html)

| Simulated situation | Expected prompt |
| --- | --- |
| You can see a person crossing. | Stop before the crosswalk and let the person cross. |
| An obstruction hides one end of the crosswalk. | You cannot tell whether someone is crossing. Approach slowly enough to stop before the crosswalk and check both ways. |

## A cyclist alongside a truck turning left

A Kanto District Transport Bureau investigation describes a large truck that stopped at a red light and turned left when the light changed to green. It struck a cyclist traveling in the same direction across a crosswalk. The cyclist suffered serious injuries. The report identifies a possible failure to account for the truck’s design and blind spots when checking for other road users. [Ministry of Land, Infrastructure, Transport and Tourism (MLIT), commercial vehicle crash investigation, Truck 3, pp. 36–37](https://wwwtb.mlit.go.jp/kanto/content/000165046.pdf#page=36)

**What we want to test.** Does showing where the truck’s turn crosses the cyclist’s path help riders check for conflict even when the light is green? Stay out of the gap on the truck’s left. Leave space and wait for the turn to finish, then check the signal that applies to you and look around. These precautions do not change the driver’s duty of care. [NPA road safety handbook, p. 56](https://www.npa.go.jp/bureau/traffic/20261106kyousoku.pdf#page=56)

| Simulated situation | Expected prompt |
| --- | --- |
| The light is green. A large truck next to you is turning across your path. | Stay clear of the truck’s left side. Leave room and wait for the turn to finish. |
| The light is green. The truck blocks your view of the route ahead. | Part of the road is hidden. Wait until you can check your surroundings before deciding whether to move. |

## Evaluation procedure

1. **Check the prompts.** Select each condition and compare the displayed guidance with the tables. When spoken guidance is on, listen for the same meaning. Count any prompts that claim nobody is present or that the rider can proceed when the view is blocked. The pass threshold is zero.
2. **Test comprehension.** Ask participants indoors or while safely stopped where they would look and what they would do next. Alternate the order of the two conditions across participants, with and without text and audio prompts. Use different scenes of comparable difficulty to limit learning from repeated images. Count correct responses for yielding to pedestrians, waiting and checking for hazards under each condition.
3. **Interpret the results.** The exercise can test consistency between text and speech and whether participants notice the guidance. Detection accuracy on real footage, behavior during actual travel and reductions in crashes each need separate studies.
