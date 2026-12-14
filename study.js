// GIST Tables 1–2. Held-out success in percent, averaged across seeds.
const study = {
  paperURL: '',
  methods: [
    {key:'Uniform',    label:'Uniform',  color:'#98a1ac',dash:'3 5'},
    {key:'SGS',        label:'SGS',      color:'#444e60'},
    {key:'kNN-SGS',    label:'kNN',      color:'#827998',dash:'7 5'},
    {key:'Grid-SGS',   label:'GSGS',     color:'#647d8b'},
    {key:'GIST',       label:'GIST',     color:'#006edb'},
    {key:'GIST-Opt',   label:'GIST-Opt', color:'#33a2cf'}
  ],
  evidence: {
    // Table 12. Replay errors on the other task pools, using the same
    // method names as the generated quadruped distribution.
    shared:[
      {pool:'Hand 1M', SGS:.1487,'kNN-SGS':.0649,'Grid-SGS':.1377,GIST:.0140},
      {pool:'Arm 32K', SGS:.0892,'kNN-SGS':.2017,'Grid-SGS':.0886,GIST:.0165},
      {pool:'Arm 1M', SGS:.1586,'kNN-SGS':.1680,'Grid-SGS':.1174,GIST:.0133},
      {pool:'Arm 4M', SGS:.1618,'kNN-SGS':.0862,'Grid-SGS':.0987,GIST:.0158}
    ],
    // Table 13. Replay of SGS counts. AUROC is for rollouts on locked tasks.
    counts: [
      {robot:'Quadruped',pool:'104K',sgs:.3052,gist:.0575,auc:.923},
      {robot:'Hand',pool:'1M',sgs:.1226,gist:.0358,auc:.938},
      {robot:'Arm',pool:'32K',sgs:.1045,gist:.0259,auc:.914},
      {robot:'Arm',pool:'1M',sgs:.2184,gist:.0248,auc:.962},
      {robot:'Arm',pool:'4M',sgs:.0706,gist:.0050,auc:.947}
    ],
    // Table 20. Uncorrected MSE at 100%, 25%, 10% feedback retention.
    replay: {
      SGS:[.0737,.1295,.1694], 'kNN-SGS':[.0742,.0852,.1120],
      'Grid-SGS':[.0547,.0708,.0879], GIST:[.0107,.0192,.0346]
    }
  },
  domains: [
    {
      scene: 'Locomotion', robot:'ANYmal-D',
      task:'Find a route across 13 families of terrain, from narrow beams to islands. Training covers 104,000 configurations.',
      evaluation:'2,080 held-out routes', updates:'5,000', seeds:4,
      table:1, training:'104K', metric:'Mean held-out success',
      rows:{Uniform:57.6, SGS:63.3, 'kNN-SGS':58.3, 'Grid-SGS':58.4, GIST:75.2, 'GIST-Opt':73.6},
      extra:{PLR:57.3, 'SGS-default':62.8}
    },
    {
      scene:'Dexterity', robot:'SharpaWave',
      task:'Turn a cube, spin a rod or roll a spool. A 22-joint hand practices five families of tasks across one million configurations.',
      evaluation:'5,120 hard held-out episodes', updates:'10,000', seeds:3,
      table:1, training:'1M', metric:'Mean held-out macro success',
      rows:{Uniform:39.0, SGS:37.4, 'kNN-SGS':41.3, 'Grid-SGS':37.1, GIST:45.8, 'GIST-Opt':40.8},
      extra:{PLR:36.7, 'SGS-default':34.7}
    },
    {
      scene:'Assembly', robot:'Franka',
      task:'Align an M16 nut with a bolt and engage the threads. The training budget stays fixed as the pool grows from 32,000 to four million configurations.',
      evaluation:'3,456 held-out tasks', updates:'5,000', seeds:3,
      table:2, training:'32K–4M', metric:'Mean held-out success',
      pools:['32K','1M','4M'], counts:[32768,1000000,4000000],
      rows:{
        Uniform:[5.0,1.8,3.3], SGS:[34.3,29.3,2.0],
        'kNN-SGS':[9.5,21.0,21.1], 'Grid-SGS':[34.8,35.5,31.1],
        GIST:[35.9,46.5,54.6], 'GIST-Opt':[24.2,39.6,43.5]
      }
    }
  ]
};
