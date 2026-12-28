// Ordering is part of the Blood ABI. A single catalog entry owns every recipe.
export const studioChoices = Object.freeze({
  inputFilters: Object.freeze([
    'Price',
    'Median',
    'Kalman',
    'Hull',
    'Adaptive',
    'Exponential',
    'Weighted',
    'Double exponential',
    'Midrange',
    'Upper quartile',
    'Lower quartile'
  ]),
  centers: Object.freeze([
    'Kalman filter',
    'Hull moving average',
    'Kaufman adaptive average',
    'Triple EMA',
    'Zero-lag EMA',
    'Wilder average',
    'Triangular average',
    'Gaussian average',
    'Arnaud Legoux average',
    'Sine-weighted average',
    'Rolling median',
    'Midrange',
    'Trimmed mean',
    'Regression endpoint',
    'Simple average',
    'Exponential average',
    'Weighted average',
    'Double EMA'
  ]),
  spreads: Object.freeze([
    'Line',
    'Deviation',
    'Mean absolute deviation',
    'Median absolute deviation',
    'Interquartile',
    'Interdecile',
    'Range',
    'Average move',
    'RMS move',
    'Largest move',
    'Downside',
    'Upside'
  ])
})

export function studioPreset(name, { period = 20, smoothing = 5, width = 2 } = {}) {
  const parts = name.split(' · ')
  const center = parts.shift()
  const inputFilter = parts[0]?.endsWith(' input') ? parts.shift().slice(0, -6) : 'Price'
  const spread = parts[0]?.endsWith(' bands') ? parts.shift().slice(0, -6) : 'Line'
  const saved = [center, inputFilter !== 'Price' && inputFilter + ' input',
    spread !== 'Line' && spread + ' bands'].filter(Boolean).join(' · ')
  if (parts.length || saved !== name) throw new RangeError('Unknown Studio preset ' + name)
  const options = { id: 796, inputFilter, center, spread, period, smoothing, width }
  parameters(options, 0)
  return options
}

function choice(list, value, field) {
  const index = list.indexOf(value)
  if (index < 0) throw new RangeError('Unknown ' + field + ' ' + value)
  return index
}

export function parameters(options, n) {
  const { id, period = id === 796 ? 20 : 14, inputFilter = 'Price', smoothing = 5,
    center = 'Simple average', spread = 'Deviation', width = 2,
    deviation = 'population', warmup = 'native', visibleRange } = options
  const max = id === 796 ? 500 : [6, 9, 26, 37, 346].includes(id) ? 1000 : 512
  if (!Number.isInteger(period) || period < 2 || period > max)
    throw new RangeError('Period must be an integer from 2 to ' + max)
  const range = id === 798 || id === 799
  const { start = 0, end = n } = range && visibleRange ? visibleRange : {}
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || start > end || end > n)
    throw new RangeError('Expected 0 <= visibleRange.start <= visibleRange.end <= bars.length')
  if (options.deviation !== undefined && (id !== 346 || !['sample', 'population'].includes(deviation)))
    throw new RangeError('Study 346 accepts sample or population deviation')
  if (options.warmup !== undefined && (id !== 142 || !['native', 'full'].includes(warmup)))
    throw new RangeError('Study 142 accepts native or full warmup')
  if (id !== 796) {
    if (['inputFilter', 'smoothing', 'center', 'spread', 'width'].some(k => options[k] !== undefined))
      throw new RangeError('Recipe options require study 796')
    if ((id < 796 || id >= 800) && period <= 512 && deviation === 'population' && warmup === 'native')
      return { period }
    return { period, args: [0, 5, 0, Number(deviation === 'sample'), 2, start, end] }
  }
  if (!Number.isInteger(smoothing) || smoothing < 2 || smoothing > 100)
    throw new RangeError('Smoothing must be an integer from 2 to 100')
  if (!Number.isFinite(width) || width < 0.1 || width > 10)
    throw new RangeError('Width must be from 0.1 to 10')
  return { period, args: [
    choice(studioChoices.inputFilters, inputFilter, 'input filter'), smoothing,
    choice(studioChoices.centers, center, 'center'),
    choice(studioChoices.spreads, spread, 'spread'), width, start, end
  ] }
}
