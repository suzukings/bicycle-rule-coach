# Bicycle Rule Coach

[Version 0.3 lessons and documentation](README.md) · [日本語](../ja/app-guide.md)

## Version 0.2 ride demo

Choose a travel mode on the home screen and select **Start ride demo** to move through a first-person simulated scene on a bicycle, a qualifying electric kick scooter or a powered wheelchair. **Try real footage** uses a bicycle-mounted camera recording from Nagakute, Aichi, Japan. **Try your own road video** examines up to the first eight seconds of a clip on your device. See the [footage credits and terms](../../ride-footage.html).

Real footage keeps playing while the detector works. A separate frame shows the boxes and clip timestamp for each completed analysis. The app uses the same pixel checks as Signal Review for possible traffic lights. It reports that check separately from the time for the entire frame, including people and vehicles. The target is one second per frame. The timer excludes network requests, initial model setup and playback transitions. Analysis alone can take longer than a second on some devices. Check which signals and signs apply and assess the road yourself.

## Version 0.1 web beta

Open the still-image detection demo and choose a simulated sample. No account is required. The same detector used for recording review marks possible people, vehicles, bicycles and round signs, and estimates the color of each visible signal head. It draws on [Signal Review](https://github.com/suzukings/signal-review) to check round lamps and the surrounding housing. Verify which signal applies to your route and what the signs permit at the actual location.

Select **Expand view** on the camera or recording preview to enlarge the video. Supported browsers can compress recordings on the device. Play and compare both copies before saving. The original stays available if compression fails or the new file is no smaller. Both copies are temporary and belong to the current tab. **Save any footage you want to keep before closing the page.**

Browsers that support adding the app to the home screen can open the Japanese and English learning pages offline after the first successful load. The offline cache excludes recordings and the detection model. The first analysis needs an internet connection to download the model.

The lessons link to official material about actual intersections with frequent crashes. Separate synthetic samples let users try detection. Both languages offer exercises covering ordinary road junctions, expressway or motor-vehicle-only road entrances, and footage review after stopping.

[Recording and privacy](../../privacy.html#en) · [Release readiness](release-readiness.md) · [Suggest an improvement on GitHub](https://github.com/suzukings/bicycle-rule-coach/issues/new)

This prototype uses footage from the perspective of a cyclist, an electric scooter rider or a powered wheelchair user to teach traffic rules and safety checks. The goal is to help people of all ages build habits that can prevent avoidable crashes.

## Features

| Feature | How it works |
| --- | --- |
| Lessons | Stop somewhere safe and choose a mode. Explore six bicycle scenarios plus scooter and wheelchair scenarios without a camera. Learn which signal to follow and when pedestrians have priority. Supported browsers can read guidance aloud while stopped. |
| Camera and recording | All modes can record the view ahead using the rear camera. During capture the app focuses on recording video without audio. Each clip has a two-minute limit and a 32 MiB size cap. Clips that exceed the size cap are discarded. |
| Review | After stopping somewhere safe and closing the camera, select analysis to find possible signals, people, motor vehicles and bicycles. Read or listen to the approximate timestamps and mode-specific checks. Confirm the vehicle category before using scooter or wheelchair guidance. Choose Save to keep a local copy. |
| Comparing frames | Two timestamped frames let you compare the path of a turning vehicle with your route. Boxes around blue circular shapes help you inspect the symbol, supplementary signs and where a restriction applies. |
| Route types | Compare designated lanes for ordinary bicycles, separated cycle tracks, bicycle-only roads and routes shared with pedestrians, using Japanese transport ministry references. The guide also covers riverbanks, narrow paths, riding abreast, carrying a passenger and meeting cyclists on a sidewalk. |
| Maps | Stop in a safe place before using the map link to open Google Maps. |

**Signal Review** is an earlier prototype for comparing round lamps and left, straight and right arrows in dashcam footage. It explores how occlusion and multiple signal heads affect recognition. Bicycle Rule Coach helps users review possible detections against the rules for their vehicle and route. [Signal Review demo](https://suzukings.github.io/signal-review/?lang=en#lane) · [Source code](https://github.com/suzukings/signal-review)

## Travel modes

| Mode | Scope and checks |
| --- | --- |
| Bicycle | Learn the differences between riding on the left side of the roadway, following a pedestrian signal marked for pedestrians and bicycles, and riding on a sidewalk where cycling is permitted. [National Police Agency (NPA) cycling portal](https://www.npa.go.jp/bureau/traffic/bicycle/portal/rule.html) |
| Electric kick scooter | This mode covers vehicles confirmed as **specified small motorized bicycles** (特定小型原動機付自転車). A plate shows registration. Confirm the category in the manual, with the manufacturer or on the transport ministry’s list of verified models. Normally ride on the left side of the roadway. Sidewalk use requires both a permitted section and a vehicle meeting the special low-speed conditions (特例特定小型原動機付自転車). These include a setting that prevents acceleration beyond 6 km/h and a flashing green maximum-speed indicator. Pedestrians have priority. [NPA rules](https://www.npa.go.jp/bureau/traffic/anzen/tokuteikogata.html) · [Ministry of Land, Infrastructure, Transport and Tourism (MLIT) vehicle classes and models](https://www.mlit.go.jp/jidosha/jidosha_fr7_000058.html) |
| Powered wheelchair | This mode covers powered wheelchairs meeting the criteria in Japan’s Road Traffic Act enforcement regulations for their users to be treated as pedestrians. Practice checking pedestrian signals, curbs and available passing space on sidewalks and at crossings. [NPA guidance](https://www.npa.go.jp/bureau/traffic/anzen/e_wheelchair.html) |

Stop somewhere safe before changing modes. The app changes its lesson and review prompts only. To change an electric scooter’s speed setting, stop and use the controls on the scooter. If you are unsure about its category or sidewalk access, consult official information and the signs at the location.

## Testing lessons based on crashes

One scenario draws on a collision between a bicycle and a pedestrian at a crosswalk. Another concerns a large truck turning left across a cyclist’s path. For each, select a clear or obstructed view and enable or disable guidance. Choose your next action. The page tallies first responses only for the current session. Repetition can affect answers, so vary the conditions and presentation order across participants. [Case reports, simulated conditions and evaluation procedure](case-studies.md)

## Running the app

[Japanese demo](https://suzukings.github.io/bicycle-rule-coach/) · [English demo](https://suzukings.github.io/bicycle-rule-coach/en.html)

This is a static site. It runs without a native build or app store registration. Try the lessons in a safe place and test the camera while stationary.

1. In the repository root, run `python3 -m http.server 8000`.
2. On the same computer, open [http://localhost:8000/en.html](http://localhost:8000/en.html).
3. For Safari on iPhone or Chrome on Android, serve the same files over HTTPS, for example through GitHub Pages. Camera access is usually unavailable if you open the computer’s local network IP address over plain HTTP on a phone.
4. To use the camera, grant permission when prompted. Close the camera when you are ready to review footage safely. Start analysis if desired. The first run downloads external libraries and the trained model, using approximately 20 MB of data.

For GitHub Pages, open **Settings → Pages**, choose **Deploy from a branch**, select the branch and use **/(root)** as the publishing folder. With Node.js installed, run `node --test` from the same repository root. [GitHub Pages configuration](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Older devices and processing limits

- Proposed test devices include a first-generation iPhone SE running Safari on iOS 15.8.x and low-end Android devices running Chrome on Android 10 or later. Recording, optional analysis and battery use have yet to be verified on these physical devices. [Apple security releases](https://support.apple.com/en-us/100100) · [Chrome for Android requirements](https://support.google.com/chrome/answer/95346?co=GENIE.Platform%3DAndroid&hl=en)
- The app requests 640 × 360 video at 15 fps and targets about 750 kbps. Actual resolution, frame rate and format depend on the device and browser. The app does not use GPS or run AI analysis while recording.
- Recording review runs only on request after capture. It samples up to five frames and limits each image to 384 pixels in width. Reading lessons, viewing sample images, playing recordings and saving files do not require the model. The first detection run on a sample or recording does require internet access.
- Keep the browser in the foreground during recording. Stop recording before opening an external map.

## Signals and phone use for cyclists in Japan

| Situation | What to check |
| --- | --- |
| Riding on the roadway | Generally follow the vehicle signal facing you. If the facing pedestrian signal is marked 歩行者・自転車専用 (pedestrians and bicycles), follow that signal. |
| Roadway or designated lane | Generally ride on the left. Where a dedicated lane for ordinary bicycles is designated, use that lane. |
| Sidewalk where cycling is permitted | Sidewalk riding is allowed only in specific circumstances, such as where signs permit it. Give pedestrians priority. Normally ride slowly on the side nearest the roadway. Stop if you would obstruct pedestrians. |
| Using a crosswalk | Follow the facing pedestrian signal. Use a designated bicycle crossing if one is nearby. |
| Applicable signal is red | Do not cross the stopping point. Where there is a stop line, stop immediately before it. |
| Applicable signal is green | The light permits movement. Check both directions and look for people crossing before moving. |
| Applicable pedestrian signal is flashing green | Do not start crossing. |
| Phone mounted in a holder | Staring at the screen while riding is prohibited. Stop somewhere safe to operate the phone or check maps. |

Sources include [MLIT road guidance](https://www.mlit.go.jp/road/soudan/soudan_05b_01.html), the [Tokyo Metropolitan Police Department’s cycling guide](https://www.keishicho.metro.tokyo.lg.jp/kotsu/jikoboshi/bicycle/rule.html), the [NPA cycling portal](https://www.npa.go.jp/bureau/traffic/bicycle/portal/rule.html), [NPA phone-use guidance](https://www.npa.go.jp/bureau/traffic/keitai/info.html), [Road Traffic Act](https://laws.e-gov.go.jp/law/335AC0000000105) articles 7 and 71, and [Road Traffic Act Enforcement Order](https://laws.e-gov.go.jp/law/335CO0000000270) article 2.

## Left-turning vehicles and cycling routes

A vehicle turning left ahead does not give you permission to switch from the roadway to the sidewalk. If you are already riding on a permitted sidewalk, slow down and yield to pedestrians. Check for vehicles before crossing driveways and other places where vehicles can turn across your path. [MLIT road guidance](https://www.mlit.go.jp/road/soudan/soudan_05b_01.html) · [Nagasaki Prefectural Police on left-turn collisions](https://www.police.pref.nagasaki.jp/police/kotsu-anzen/nirinsha/crossing/)

A designated lane for ordinary bicycles (普通自転車専用通行帯) forms part of the roadway. Keep to the left edge of a physically separated cycle track (自転車道) and observe any one-way signs. On a bicycle-only road (自転車専用道路), check the entrance signs and permitted direction and generally keep left. Blue chevrons indicate position and direction. They do not by themselves create an exclusive lane. [MLIT and NPA cycling infrastructure guidelines, p. 119](https://www.npa.go.jp/bureau/traffic/bicycle/pdf/20240625guideline.pdf#page=119) · [Tokyo Metropolitan Police Department on bicycle markings](https://www.keishicho.metro.tokyo.lg.jp/kotsu/jikoboshi/bicycle/menu/navimark.html)

The review tool flags possible blue circular signs by color and shape. Check the footage before saving to verify the bicycle or pedestrian symbols, supplementary plates, sign orientation, where the rule applies, any vehicle’s turn and your riding position. Treat anything missing or illegible as unconfirmed.

At a riverbank, check entrance restrictions and the operator’s instructions. Ride slowly in single file on narrow shared sections. Riding abreast on roads is generally prohibited. Where signs permit it, at most two ordinary bicycles may ride side by side. Check prefectural rules for passenger exceptions. When meeting another cyclist on a sidewalk, slow down and give pedestrians priority. If there is room, pass with the other cyclist on your right. [Road Traffic Act](https://laws.e-gov.go.jp/law/335AC0000000105) · [NPA road safety handbook, p. 26](https://www.npa.go.jp/bureau/traffic/20261106kyousoku.pdf#page=26) · [MLIT Edogawa River pedestrian and bicycle route](https://www.ktr.mlit.go.jp/edogawa/edogawa00109.html)

## Reviewing encounters and spoken guidance

Ten scenarios cover oncoming vehicles, left-turning vehicles, doors of parked vehicles, vehicles overtaking from behind, people crossing, pedestrians ahead, pedestrians coming toward you, bicycles, wheelchairs and narrow sections such as riverbank paths.

Select **Analyze up to five frames** to sample the clip. Select **Analyze around this moment** for up to three frames near the playback position, roughly 0.6 seconds before and after it. Each sampled frame shows boxes and categories. The review also highlights possible people, vehicles and bicycles near the center. Verify actual direction, distance, other people’s intentions and anything behind the forward-facing camera by looking around or inspecting the original footage.

The app separates written text from spoken wording. A dictionary lists *ki shingō* (きしんごう) for 黄信号, meaning a yellow light. The Japanese voice uses *kiiro shingō* (きいろしんごう), as in police materials for children. Speech formatting also covers signal colors, traffic terminology, vehicle classes and speed. [Digital Daijisen](https://kotobank.jp/word/黄信号-473865) · [Saitama Prefectural Police teaching materials, p. 4](https://www.police.pref.saitama.lg.jp/documents/19763/syougakuseihokou0407.pdf#page=4)

When a frame contains at least two possible people, the app displays the candidate count and advises waiting if there is too little room. Different guides cover unsignalized crosswalks and areas near intersections without crosswalks. Guidance on hand signals and communicating intent is available for all three modes in both languages. Check lights and road markings outside the camera view yourself. [NPA guidance on pedestrian priority](https://www.npa.go.jp/bureau/traffic/oudanhodou/info.html) · [Road Traffic Act Enforcement Order, articles 4 and 21](https://laws.e-gov.go.jp/law/335CO0000000270?occasion_date=20260801)

Japanese and English offer the same modes, recording features and analysis. Before switching the main app’s language, close the camera, save recordings you need and clear the temporary recording.

## Scope and handling of footage

On supported cameras and browsers, select the phone’s auxiliary light while stopped. Confirm it is on before recording. It switches off when recording or camera use ends. At night, use the bicycle’s headlight. The low-light indicator gives a rough estimate based on pixel brightness in the analyzed frames. [NPA cycling rules](https://www.npa.go.jp/bureau/traffic/bicycle/portal/rule.html) · [Japan Automobile Federation guidance](https://jaf.or.jp/common/safety-drive/bicycle-safety/bicycle-rules)

The app estimates possible colors in areas that resemble signal heads. Framing, distance, backlighting, darkness, flashing lamps and obstructions can all cause misses or false positives. Boxes around people, motor vehicles or bicycles may give no information about their direction or intended path. A single person or bicycle may appear in multiple sampled frames. Check the vehicle’s legal class, any 6 km/h setting and indicator, sign applicability, available wheelchair clearance and curbs against the actual conditions and vehicle information.

Make decisions using the actual signals, signs, road markings and surroundings. The prototype cannot determine which signal governs your route, measure the distance to others, determine whether you crossed a stop line or establish whether a traffic violation occurred. Detection accuracy on public roads and any effect on crash rates remain unverified.

The browser processes video and runs inference locally. For object detection, the app downloads [TensorFlow.js](https://github.com/tensorflow/tfjs) 4.22.0, [COCO-SSD](https://github.com/tensorflow/tfjs-models/tree/master/coco-ssd) 2.2.3 and a trained model from external servers on demand.

Choose Save to keep footage. Protect the privacy of anyone whose face, license plate or other identifying details appear in a clip.

## License

The project includes the same [MIT license](../../LICENSE) as Signal Review. TensorFlow.js and COCO-SSD retain their respective licenses.
