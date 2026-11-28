import $ from "jquery";
$("#input-loot-luck-calculate").on("click", () => {
    let trials = Number($("#input-loot-luck-trials").val() ?? 0);
    let successes = Number($("#input-loot-luck-successes").val() ?? 0);
    let chance = Number($("#input-loot-luck-chance").val() ?? 0) / 100;
    let exact_chance;
    let success = 0, pr = 0;
    function loot_luck_calculate() {
        // single case
        // exact_chance *= (chance ** success)
        // *= ((1 - chance) ** (trials - success))
        // combinations (C(trials, successes))
        // *= (trials * ... * (trials - successes + 1)) ***main thread
        // /= (successes!)
        if (success <= successes) {
            let trial_counter = trials - success + 1;
            let counter;
            exact_chance = 1;
            // exact_chance *= (chance ** success)
            counter = 0;
            while (counter != success) {
                if (exact_chance > 100000 || trial_counter === trials + 1) {
                    exact_chance *= chance;
                    counter += 1;
                }
                else {
                    exact_chance *= trial_counter;
                    trial_counter += 1;
                }
            }
            // exact_chance *= ((1 - chance) ** (trials - success))
            counter = 0;
            while (counter != trials - success) {
                if (exact_chance > 100000 || trial_counter === trials + 1) {
                    exact_chance *= 1 - chance;
                    counter += 1;
                }
                else {
                    exact_chance *= trial_counter;
                    trial_counter += 1;
                }
            }
            // exact_chance /= (successes!)
            counter = 1;
            while (counter != success + 1) {
                if (exact_chance > 100000 || trial_counter === trials + 1) {
                    exact_chance /= counter;
                    counter += 1;
                }
                else {
                    exact_chance *= trial_counter;
                    trial_counter += 1;
                }
            }
            success += 1;
            pr += exact_chance;
            $("#loot-luck > section > div > div:nth-child(2) > div:nth-child(1) > div:nth-child(2)").html(Math.round(success / successes * 10000) / 100 + "%");
            setTimeout(loot_luck_calculate, 0);
        }
        else {
            pr -= exact_chance;
            $("#loot-luck > section > div > div:nth-child(2) > div:nth-child(1) > div:nth-child(2)").html("");
            let pr_percent = pr * 100;
            let pr_difference_percent = 100 - pr_percent;
            let formatted_pr;
            console.log(pr_percent);
            console.log(exact_chance);
            if (pr_difference_percent > 0 && pr_difference_percent < 1e-4) {
                formatted_pr = "100 - " + pr_difference_percent.toExponential(2).replace("e", " * 10^");
            }
            else if (pr_percent > 0 && pr_percent < 1e-4) {
                formatted_pr = pr_percent.toExponential(2).replace("e", " * 10^");
            }
            else {
                formatted_pr = String(Math.round(pr_percent * 10000) / 10000);
            }
            let exact_chance_percent = exact_chance * 100;
            let formatted_exact_chance;
            if (exact_chance_percent > 0 && exact_chance_percent < 1e-4) {
                formatted_exact_chance = exact_chance_percent.toExponential(2).replace("e", " * 10^") + "%";
            }
            else {
                formatted_exact_chance = Math.round(exact_chance_percent * 10000) / 10000 + "%";
            }
            $("#loot-luck > section > div > div:nth-child(2) > div:nth-child(2)").html("Percentile Rank: " + formatted_pr);
            $("#loot-luck > section > div > div:nth-child(2) > div:nth-child(3)").html("Exact Chance: " + formatted_exact_chance);
        }
    }
    if (trials >= successes && successes >= 0 && chance > 0) {
        loot_luck_calculate();
    }
});
