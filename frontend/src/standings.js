const format = new Intl.NumberFormat('ru-RU')

export function renderStandings(table, players) {
  const body = table.tBodies[0]
  body.replaceChildren()
  let place = 1
  players.forEach(({ player, points }, index) => {
    if (index && points !== players[index - 1].points) place = index + 1
    const row = body.insertRow()
    const rank = document.createElement('span')
    rank.className = 'rank'
    rank.textContent = place
    const name = document.createElement('bdi')
    name.textContent = player
    const label = document.createElement('span')
    label.className = 'player'
    label.append(rank, name)
    row.insertCell().append(label)
    row.insertCell().textContent = format.format(points)
  })
}
