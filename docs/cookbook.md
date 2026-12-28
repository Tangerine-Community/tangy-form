# Tangy Form Cookbook
Examples of different recipes when using Tangy Form.

## Skip a question based on input in another question
In the following example we ask an additional question about tangerines if the user indicates that they do like tangerines.

[Run example](https://codepen.io/rjsteinert/pen/QWwQwPJ)

Using `skip-if`:
```
<tangy-form id="my-form" title="My Form">
  <tangy-form-item id="item1">
    <tangy-checkbox name="input1">
      Do you like tangerines?
    </tangy-checkbox>
    <tangy-input 
      name="input2"
      label="Where do tangerines come from?"
      skip-if="getValue('input1') === ''">
    </tangy-input>
  </tangy-form-item>
</tangy-form>
```
Using helper functions:
```
<tangy-form id="my-form" title="My Form">
  <tangy-form-item id="item1"
    on-change="
      if (getValue('input1') === '') {
        skip('input2')
      } else {
        unskip('input2')
      }
    "
  >
    <tangy-checkbox name="input1">
      Do you like tangerines?
    </tangy-checkbox>
    <tangy-input 
      name="input2"
      label="Where do tangerines come from?"
    >
    </tangy-input>
  </tangy-form-item>
</tangy-form>
```

## Skip sections based on input
In the following example, wether or not you answer yes or no to the question, you will end up on a different item.

[Run example](https://codepen.io/rjsteinert/pen/WNbjPjZ)
```
<tangy-form id="my-form" title="My Form"
  on-change="
    if (getValue('likes_tangerine') === 'yes') {
      sectionEnable('item2')
      sectionDisable('item3')
    } else {
      sectionDisable('item2')
      sectionEnable('item3')
    }      
  "
>
  <tangy-form-item id="item1">
    <tangy-radio-buttons name="likes_tangerines" label="Do you like tangerines?">
      <option value="yes">Yes</option>
      <option value="no">No</option>
    </tangy-radio-buttons>
  </tangy-form-item>
  <tangy-form-item id="item2">
    That's great! We'll make sure to supply you plenty of tangerines.
  </tangy-form-item>
  <tangy-form-item id="item3">
    That's ok. We'll make sure to provide other fruit for you.
  </tangy-form-item>
</tangy-form>
```


## Valid by number of decimal points
In the following example, we validate user input by number of decimal points.

[Run Example](https://codepen.io/rjsteinert/pen/bGNWzrr)
```

<tangy-form id="my-form" title="My Form">
  <tangy-form-item id="item1">
    <tangy-input name="one" label="Valid to one decimal point." valid-if="/^[0-9]+\.[0-9]/.test(input.value)"></tangy-input>
    <tangy-input name="two" label="Valid to two decimal points." valid-if="/^[0-9]+\.[0-9][0-9]/.test(input.value)"></tangy-input>
    <tangy-input name="three" label="Valid to two three points." valid-if="/^[0-9]+\.[0-9][0-9][0-9]/.test(input.value)"></tangy-input>
  </tangy-form-item>
</tangy-form>
```


## Valid if greater or less than other input

[Run Example](https://codepen.io/rjsteinert/pen/jOEGbGK)
```
<tangy-form id="my-form" title="My Form">
  <tangy-form-item id="item1">
    <tangy-input 
      name="lucky_number"
      label="What is your lucky number?"
      type="number"
    ></tangy-input>
    <tangy-input
      name="question_two"
      label="What is a number greater than or equal to your lucky number?"
      type="number"
      valid-if="parseInt(getValue('lucky_number')) <= parseInt(getValue('question_two'))"
      error-text="Number must be greater than or equal to your lucky number."
    ></tangy-input>
    <tangy-input
      name="question_three"
      label="What is a number less than or equal to your lucky number?"
      type="number"
      valid-if="parseInt(getValue('lucky_number')) >= parseInt(getValue('question_three'))"
      error-text="Number must be less than or equal to your lucky number."
    ></tangy-input>
  </tangy-form-item>
</tangy-form>
```

## Allowed date range based on today

[Run Example](https://codepen.io/rjsteinert/pen/mdyBeLm)
```
<tangy-form id="my-form" title="My Form">
  <tangy-form-item 
    id="item1"
    on-open="
      const currentYear = parseInt(new Date().getFullYear())
      inputs.some_date.setAttribute('min-year', currentYear)
      inputs.some_date.setAttribute('max-year', currentYear + 1)
    "
  >
    <tangy-partial-date 
      name="some_date"
      label ="Some date in this year or next:"
    >
    </tangy-partial-date>
  </tangy-form-item>
</tangy-form>
```

## Flag choice as discrepancy and/or warning and show or hide content depending
[Run Example](https://codepen.io/rjsteinert/pen/eYmGGbM)
```
<tangy-form id="my-form" title="My Form">
  <tangy-form-item id="item1">
    <tangy-radio-buttons
      name="input1"
      label="Answer No or Maybe and this question will be flagged with a warning. Answer No and this question will be flagged with a discrepancy. If your selection causes a discrepancy or warning to be flagged, you may click submit again to proceed. If however you selected No, submitted, then selected Maybe, because you changed your selection you will be required to click submit one last time."
      warn-if="getValue('input1') === 'maybe' || getValue('input1') === 'no'"
      discrepancy-if="getValue('input1') === 'no'"
      discrepancy-text="This is a discrepancy."
      warn-text="This is a warning."
    >
      <option value="maybe">Maybe</option>
      <option value="no">No</option>
      <option value="yes">Yes</option>
    </tangy-radio-buttons>
    <tangy-box name="box1" show-if="getValue('input1') === 'maybe' || getValue('input1') === 'no'">
      This box is an example of giving feedback in a more proactive way as opposed to waiting until the user clicks submit/next.
    </tangy-box>
    <tangy-box name="box2" show-if="inputs.input1.hasDiscrepancy === true || inputs.input1.hasWarning === true">
      This box is an example of how inputs and content can base logic around wether a discrepancy or warning has been flagged.
    </tangy-box>
  </tangy-form-item>
</tangy-form>
```

## Indicate a mutually exclusive option in a checkboxes group such as "None of the above"
In the following example when you make a selection of a fruit and then choose one of the mutually exclusive options, your prior selections will be deselected.

![Jan-03-2020 13-48-05](https://user-images.githubusercontent.com/156575/71742567-37efed00-2e30-11ea-999c-9afe2e0b9492.gif)

[Run Example](https://codepen.io/rjsteinert/pen/WNbMveY)

```
<tangy-form id="my-form" title="My Form">
  <tangy-form-item id="item1">
    <tangy-checkboxes name="favorite_fruits" label="What are some of your favorite fruits?">
      <option value="orange">Orange</option>
      <option value="banana">Banana</option>
      <option value="tangerine">Tangerine</option>
      <option value="favorite_is_not_an_option" mutually-exclusive>None of the above.</option>
      <option value="na" mutually-exclusive>I don't like fruit.</option>
    </tangy-checkboxes>
  </tangy-form-item>
</tangy-form>
```

## Lay out options as tiles, and answer with pictures
`layout` arranges the options of `tangy-radio-buttons`, `tangy-radio-blocks` and `tangy-checkboxes`. Leave it off for the usual list.

- `wrap`: each option is as wide as its words; rows wrap.
- `squares`: equal square tiles (`--tangy-option-tile-size`, default `6.5rem`).
- `fit`: all options on one row; the text shrinks together until the longest label fits (never below 10px).

In a layout, radio buttons and checkboxes become bordered boxes: tap anywhere in a box to choose it, and the chosen box gets a green border (`--tangy-option-selected-border-color`).

`<option image="...">` shows a picture on radio blocks and checkboxes. Its size is `--tangy-option-image-width` / `--tangy-option-image-height` (default `50px`). `image-display` places it:

- not set: the picture sits beside the text.
- `top`: the picture sits above the text.
- `fill`: the picture covers the whole tile and the text is hidden on screen (it is still saved and read by screen readers). An option with no picture shows its text. Once one is chosen, the others fade a little.

None of these settings changes the saved data. See `demo/tangy-option-layouts.html`.

```
<tangy-radio-blocks name="status" label="Status" layout="fit" image-display="top">
  <option value="1" image="./assets/present.svg">Present</option>
  <option value="2" image="./assets/absent.svg">Absent</option>
  <option value="3" image="./assets/left-early.svg">Left early</option>
</tangy-radio-blocks>

<tangy-checkboxes name="breakfast" label="What did you eat this morning?" layout="squares" image-display="fill">
  <option value="porridge" image="./assets/porridge.jpg">Porridge</option>
  <option value="bread" image="./assets/bread.jpg">Bread</option>
  <option value="tea" image="./assets/tea.jpg">Tea</option>
</tangy-checkboxes>
```

## Show a timer in an item
Let's say you want to show a timer of how long someone has been on a single item. This calculates the time since item open and displays number of seconds since then in a tangy-box.

[Run Example](https://codepen.io/rjsteinert/pen/abzYqvb)
```
<tangy-form id="my-form" title="My Form">
  <tangy-form-item id="item1" 
    on-open="
      const openTime = Date.now()
      setInterval(() => {
        inputs.timer.innerHTML = `${Math.floor((Date.now() - openTime)/1000)}`
      }, 50)
    "
  >
     <tangy-box name="timer"></tangy-box>
  </tangy-form-item>
</tangy-form>
```

## Capture the time between two items
Sometimes we want to know how much time passed between two points in a form.

[Run Example](https://fluorescent-value.glitch.me/) - [Open Code](https://glitch.com/edit/#!/fluorescent-value) - [Open Editor](https://delightful-vicuna.glitch.me/)
```
<tangy-form id="my-form" title="Capture the time between two items">

  <tangy-form-item 
    id="item1" 
    title="Item 1"
  >
    <tangy-box>
      Ready to start? Click next and the timer will begin.
    </tangy-box>
  </tangy-form-item>

  <tangy-form-item
    id="item2"
    title="Item 2"               
    on-open="
      inputs.start_time.value = Date.now()       
    "     
  >
    <tangy-box>
      Time is being tracked now by storing the current time in a hidden input. Click next to conclude.
    </tangy-box>
    <tangy-input name="start_time" hidden></tangy-input>
  </tangy-form-item>

  <tangy-form-item 
    id="item3"
    title="Item 3"
    on-open="
      inputs.end_time.value = Date.now()
      inputs.time_between.value = parseInt(getValue('end_time')) - parseInt(getValue('start_time'))
    "
  >
    <tangy-box>
      The timer has concluded.
    </tangy-box>
    <tangy-input name="end_time" hidden></tangy-input>
    <tangy-input name="time_between" inner-label="Time between items in milliseconds"></tangy-input>
  </tangy-form-item>

</tangy-form>
```


## Record audio or video with a length limit, or in the background
`max-duration` (in seconds) on `tangy-audio-recording` and `tangy-video-capture` sets the limit and the quality. It is rounded up to 5, 15 or 30 minutes, and never goes past 60 minutes. The recording stops by itself at the limit. The default is 5 minutes, or 60 with `background`.

`min-duration` (in seconds) refuses a shorter recording. The default is 0, no minimum. An empty recording is always refused.

| Max length | Audio | Largest audio | Video | Largest video |
|---|---|---|---|---|
| 5 min (300) | 64 kbps (48 kHz) | 2.4 MB | 720p, 1.5 Mbps | ~57 MB |
| 15 min (900) | 32 kbps (48 kHz) | 3.6 MB | 720p, 1 Mbps | ~116 MB |
| 30 min (1800) | 24 kbps (24 kHz) | 5.4 MB | 480p, 600 kbps | ~142 MB |
| 60 min (3600) | 16 kbps (16 kHz) | 7.2 MB | 360p, 350 kbps | ~172 MB |

Both inputs send each 5-second piece as a bubbling `TANGY_MEDIA_CHUNK` event (`detail: {value, index, data}`), so the app can save it at once, and the whole recording as `TANGY_MEDIA_UPDATE` when it stops.

`background` on `tangy-audio-recording` records the whole form with no buttons, from the moment the input appears. It stops when the form is submitted or closed. If the form is resumed, it records a new part: the events carry `part` (2, 3, ...), and the limit counts all parts together.

```
<tangy-audio-recording name="interview" label="Record the answer" max-duration="900"></tangy-audio-recording>

<tangy-audio-recording name="session_audio" background></tangy-audio-recording>

<tangy-video-capture name="reading" label="Record the child reading" max-duration="300"></tangy-video-capture>
```
